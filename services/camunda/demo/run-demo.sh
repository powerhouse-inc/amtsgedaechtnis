#!/usr/bin/env bash
# Deploys the demo process + DMN, runs one instance through the user task and deletes it.
# Usage: services/camunda/demo/run-demo.sh [betrag]
set -euo pipefail
cd "$(dirname "$0")"
B=http://127.0.0.1:8080/v2
c() { curl -sf -u demo:demo -H 'content-type: application/json' "$@"; }
num() { grep -o "\"$1\":\"[0-9]*\"" | head -1 | grep -o '[0-9]*'; }

curl -sf -u demo:demo -X POST $B/deployments -F resources=@antrag.bpmn -F resources=@einstufung.dmn >/dev/null
PI=$(c -X POST $B/process-instances \
  -d "{\"processDefinitionId\":\"antrag-pruefung\",\"variables\":{\"antragsteller\":\"Erika Mustermann\",\"betrag\":${1:-2500}}}" | num processInstanceKey)
echo "process instance $PI"
for _ in $(seq 1 20); do
  UT=$(c -X POST $B/user-tasks/search -d "{\"filter\":{\"processInstanceKey\":\"$PI\",\"state\":\"CREATED\"}}" | num userTaskKey || true)
  [ -n "$UT" ] && break; sleep 1
done
echo "user task $UT"
c -X POST $B/user-tasks/$UT/assignment -d '{"assignee":"sachbearbeiterin.mueller"}'
c -X POST $B/user-tasks/$UT/completion -d '{"variables":{"entscheidung":"genehmigt","begruendung":"Unterlagen vollständig"},"action":"approve"}'
for _ in $(seq 1 20); do
  c $B/process-instances/$PI | grep -q '"state":"COMPLETED"' && break; sleep 1
done
echo "completed; deleting"
c -X POST $B/process-instances/$PI/deletion -d '{}'
for i in $(seq 1 60); do
  code=$(curl -s -o /dev/null -w '%{http_code}' -u demo:demo $B/process-instances/$PI)
  [ "$code" = 404 ] && echo "GET /v2/process-instances/$PI -> 404 after ${i}s" && exit 0; sleep 1
done
echo "instance still visible after 60s" >&2; exit 1

# Amtsgedächtnis

**Camunda 8 may forget. The Verwaltungsakte does not.**

A tech demo for German public-sector BPMN integrators. A Bauantrag runs through three human approvals
in a real Camunda 8.10 cluster. A Zeebe exporter writes every engine record as a typed operation into a
Powerhouse document, the *Verfahrensakte*. Then the process instance is deleted in Camunda
(`POST /v2/process-instances/{key}/deletion`, "Deletion is irreversible."). Operate returns 404. The
Akte still answers the auditor's question: who approved, when, under which rule, and what the state was
before. Every decision is sealed into a hash chain that the browser re-verifies.

Nothing is mocked. The people and the authority are invented (DEMO); the engine, the exporter, the
deletion and the record are real.

```
Camunda 8.10.8 (docker, H2)                         Powerhouse (Switchboard :7633)
 Zeebe broker ─ PowerhouseExporter.jar ─ HTTP ───▶ subgraph amtsgedaechtnis-api
   records: PROCESS_INSTANCE, USER_TASK,            ingestZeebeRecords(records)
   VARIABLE, DECISION_EVALUATION,                    → lib/zeebe/translate.ts (pure)
   HISTORY_DELETION, …                               → typed ops on amtsgedaechtnis/verfahrensakte
   ack position only after Powerhouse accepted       (one Akte per process instance)
 REST /v2 :8080 ◀── bridge mutations ── Bühne (Connect route /buehne) · editor in Connect
```

## Das Gedächtnis: the Knowledge Vault

The Akte is the record of one case. The office's memory is a Knowledge Vault
([`@powerhousedao/knowledge-note`](https://github.com/apeiron-M/bai-knowledge-note), installed as a package):
**every decision becomes one knowledge note.**

- Drive *Amtsgedächtnis · Wissen (DEMO)*, opened in Connect with the Knowledge Vault app (chat with
  citations, search, topics, graph). Created on first use, with the app's folders and singletons.
- One `bai/source` per Akte (`provenance.url = akte:<documentId>`), one `bai/knowledge-note` of type
  `DECISION` per Entscheidung: title as one sentence, Vorhaben, Gebäudeklasse, Verfahren, rule and DMN hit,
  four-eyes result, seal. Topics (`§ 63 BauO Bln`, `Gebäudeklasse 3`, the task, the decision) find similar cases.
- Edges: note `DERIVED_FROM` its source; note `BUILDS_ON` the note of the previous decision (the Akte's hash
  chain as a graph).
- Notes arrive `IN_REVIEW`, authored by `amtsgedaechtnis/zeebe-export`. A person approves them in the vault;
  the vault refuses self-approval, so a machine never makes its own notes canonical.
- Written after every exporter batch (`ingestZeebeRecords`); the ack follows the Akte, a vault failure is logged
  and made good on the next run. `mutation { amtsgedaechtnisApiGedaechtnisAbgleichen { quellen notizen fehler } }`
  backfills all Akten; it is idempotent (key `akte:<id>#<entscheidung>` in the note's provenance).
- Deterministic: no LLM in the ingest path. The vault's chat needs a model you choose (OpenRouter or local).

## Run it

Needs Docker, Node 24, pnpm.

```sh
pnpm install
pnpm demo:up      # exporter jar (Maven in Docker), Switchboard+Connect if not running,
                  # Camunda 8.10.8 with the exporter, deploys BPMN + DMN, prints URLs
pnpm demo:e2e     # headless proof of all three beats (~12 s)
```

- Bühne (stage, 1920×1080, → or space for the next beat): <http://localhost:2633/buehne>
- Operate / Tasklist: <http://127.0.0.1:8080/operate> (demo / demo)
- `pnpm demo:reset` wipes Camunda (`compose down -v`). The Akten stay.

The presenter script (German) is [docs/DEMO.md](docs/DEMO.md); the design is
[docs/superpowers/specs/2026-11-05-amtsgedaechtnis-design.md](docs/superpowers/specs/2026-11-05-amtsgedaechtnis-design.md).

## What is where

| Path | What |
| --- | --- |
| `exporter/` | Zeebe exporter (Java 21, JDK only, Apache-2.0 SPI). Filters, batches, POSTs, acks only after success; acks filtered records so compaction never stalls; backpressure when the buffer is full. `bash exporter/build.sh` |
| `services/camunda/` | Camunda 8.10.8 orchestration (Zeebe + Operate + Tasklist, H2), host network bound to loopback, exporter mounted |
| `processes/` | `baugenehmigung.bpmn` (3 Camunda user tasks with `titel`/`regel` headers, reject paths) and `verfahrensart.dmn` (§ 63 / § 64 BauO Bln) |
| `document-models/verfahrensakte/` | The record: engine ref, variables, rule evaluations (matched rule ids), tasks with the state shown to the official, decisions (hash-chained, four-eyes check), timeline of every exported record, engine deletion note. Every engine op carries partition + log position → replays are no-ops |
| `lib/zeebe/translate.ts` | Pure Zeebe record → typed action translation |
| `lib/gedaechtnis/notiz.ts` | Pure Akte → `bai/source`, Entscheidung → `bai/knowledge-note` actions and relationships |
| `subgraphs/amtsgedaechtnis-api/gedaechtnis*.ts` | Vault sync (serialised, idempotent) and the vault drive on the reactor |
| `lib/akte-hash.ts` | Canonical form + SHA-256 seal (reducer: `@noble/hashes`; browser: WebCrypto) |
| `subgraphs/amtsgedaechtnis-api/` | Ingest (serialised, shadow state via the model's own reducer, new Akte per engine life), Akten read side, Camunda bridge |
| `editors/verfahrensakte-editor/` | The Akte in Connect: sheets, stamps, rule, prior state, chain check, printable Prüfbericht |
| `hosts/connect/routes/buehne.tsx` | The demo stage: Camunda left, Akte right, exporter stream below |
| `scripts/` | `demo.ts` (up/reset), `demo-e2e.ts` |

## Checks

```sh
npm run tsc && npm run lint && npm run test:coverage   # reducers at 100 %
bash exporter/build.sh                                  # 22 JUnit tests
pnpm demo:e2e                                           # against the live stack
```

## Known limitations (not hardened for production)

- **Actor = Camunda `assignee`.** The demo runs Camunda's API unprotected, so records carry
  `authorized_anonymous_user`; the Bühne passes the acting official. Production: Camunda Identity/OIDC
  on the record plus signed Powerhouse operations.
- **The exporter's HTTP call blocks the partition's exporter actor** while Powerhouse is down (2 s
  connect / 10 s request timeout per attempt), which also delays Camunda's own secondary-storage
  exporter. Production: async send with one batch in flight.
- **A record the reducer rejects is still acknowledged** (logged, counted as `rejected`). Production:
  dead-letter or a gap marker in the Akte.
- **Rule link:** a decision references the latest rule evaluation of the Akte; with several DMN calls
  per process, capture the evaluation at task creation instead.
- **SaaS:** exporters are not available in Camunda SaaS; the variant there is a job worker or the
  Query API (not built).
- **No backfill:** the exporter sees only records produced after it is configured.

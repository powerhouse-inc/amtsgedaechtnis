# Amtsgedächtnis — Camunda 8 forgets, the Verwaltungsakte does not

Date: 2026-11-05 · Status: BUILT 2026-11-05 (e2e green, videos recorded) in one autonomous session (Frank away; all calls below marked _[call]_ are mine, not agreed).

## Intent

Tech demo for German public sector partners (Holisticon, WDW eLab; Ritense NL) and funders.
Source: Notion TOOLS TABLE row "Camunda" (rank 1, score 20/20).

The question integrators cannot answer today:
_"Two years from now the Rechnungshof asks who approved Bauantrag #4471, when, under which rule, and what the state was before. Show me."_

Camunda 8 SaaS deletes history after 30 days by default; self-managed deletes data when no exporter needs it; instances are
deleted on purpose (DSGVO, cleanup, migration) and `POST /v2/process-instances/{key}/deletion` is irreversible.
The demo proves: **the orchestrator can forget on purpose and the decision record survives, because it never lived in the engine.**

Not said: Camunda is bad at orchestration; IDP/ABBYY failed. They do orchestration and extraction. This is the decision record.

## Goals

1. End to end, nothing mocked: real Camunda 8.10.8 self-managed (Zeebe + Operate + Tasklist, H2), a real Zeebe exporter
   (Java, Apache-2.0 SPI), a real Powerhouse reactor (Switchboard) holding one `amtsgedaechtnis/verfahrensakte` document per
   process instance, written by typed operations.
2. ~55 s on stage: Dispatch (3 human approvals) → Destroy (deletion in Camunda, docs quote on screen) → Replay
   (Operate returns nothing; Powerhouse shows the full attributed chain).
3. Money shot: split screen — left Camunda (404, "Instanz existiert nicht"), right the three-approver chain with
   actor, timestamp, rule (incl. DMN rule hit) and prior state.
4. Beyond the brief _[call]_:
   - **Hash chain**: each decision carries `hash = sha256(canonical entry + prevHash)`; the UI re-verifies in the browser
     ("Kette intakt ✓"); tampering is visible.
   - **Four-eyes check** computed by the reducer (Freigabe by someone who did not decide an earlier step).
   - **DMN provenance**: the procedure type (§ 63 vs § 64 BauO Bln) comes from a DMN table; the record keeps the matched
     rule id/index and inputs — "under which rule" is literal.
   - **Prior state** = the variables the official saw when the task was presented (snapshot at task creation).
   - **Auditor query** ("Prüfanfrage"): answer the Rechnungshof question from Powerhouse alone, printable Prüfbericht.
   - **Engine-forgetting is itself recorded** (`RECORD_ENGINE_DELETION`), so the record says when the engine forgot.
   - Headless `pnpm demo:e2e` proving all beats, and a recorded video if time allows.

## Non-goals / anti-goals

- No mockups, no fake Operate. If something is simulated (the people, the Bauamt) it is labelled DEMO.
- Not a Camunda replacement, not a Tasklist replacement. The Bühne has small task buttons only so one presenter can
  drive three officials; the same tasks are visible in real Tasklist/Operate.
- No backfill claim: the exporter sees only records after it is configured ("turn it on today, yesterday is already gone").
- SaaS variant (job worker via Query API) is out of scope; mentioned in the Regieplan.
- No real personal data. Invented Antragsteller (pseudonymised in the record), invented officials.

## Scenario _[call]_

Bauaufsicht Bezirk (DEMO), process `baugenehmigung`:

1. Start: Bauantrag eingegangen — variables `aktenzeichen`, `vorhaben`, `grundstueck`, `antragsteller` (pseudonym),
   `gebaeudeklasse`, `sonderbau`.
2. Business rule task (DMN `verfahrensart`): GK 1–3 & kein Sonderbau → vereinfachtes Baugenehmigungsverfahren § 63 BauO Bln;
   otherwise Baugenehmigungsverfahren § 64 BauO Bln. Result variable `verfahrensart`.
3. User task **Vollständigkeitsprüfung** (group `sachbearbeitung`) — rule header: Vollständigkeit der Bauvorlagen.
4. User task **Bauordnungsrechtliche Prüfung** (group `bauaufsicht`) — rule: the DMN result's Rechtsgrundlage.
5. User task **Bescheidfreigabe** (group `amtsleitung`) — rule: Vier-Augen-Prinzip / Zeichnungsbefugnis.
6. Each task ends in `freigeben` or `ablehnen` (Zeebe user task completion `action`); reject → end "Antrag abgelehnt".

Officials (invented): Sachbearbeiterin **Sabine Kühn**, Prüfingenieur **Dr. Tarek Okafor**, Amtsleiterin **Miriam Hoffmann**.

## Architecture

```
Camunda 8.10.8 (docker, host network, H2)            Powerhouse (ph-cli vetra / switchboard :7633)
 Zeebe broker ── PowerhouseExporter (jar) ── HTTP ──▶ subgraph amtsgedaechtnis-api
   ▲  records: PROCESS_INSTANCE, USER_TASK,            ingestZeebeRecords(records: [String!]!)
   │  VARIABLE, DECISION_EVALUATION, …                  → translator (pure TS, unit-tested)
   │  ack position only after Powerhouse 200            → typed actions on verfahrensakte docs
 REST /v2 (8080) ◀── bridge mutations (start, assign/complete, delete, inspect) ── Bühne (Connect route /buehne)
```

- **Exporter** (`exporter/`, Java 21, JDK-only): filter EVENT records of relevant value types, batch, POST, then
  `controller.updateLastExportedRecordPosition()` (also for filtered records) — never stall compaction; bounded buffer,
  backpressure by throwing when full. Idempotency on the receiver (per-partition positions).
- **Document model** `amtsgedaechtnis/verfahrensakte` (ext `.akte`): engine ref, status, variables, rule evaluations,
  tasks (with snapshot at presentation), decisions (chain), raw event timeline, engine deletion, export positions.
  Every engine operation carries `partitionId` + `position`; a seen position is a no-op (idempotent replays).
- **Subgraph** `amtsgedaechtnis-api`: ingest; read (`akten`, `akte`); Camunda bridge for the Bühne (`antragStellen`,
  `camundaInstanz`, `aufgabeEntscheiden`, `instanzLoeschen`) — Camunda REST is server-side only (no CORS, no creds in browser).
- **Editor** `verfahrensakte-editor`: the Prüfpfad (chain, integrity, rules, prior state, timeline) inside Connect.
- **Bühne** (`/buehne` Connect route): 1920×1080 split screen, act bar Dispatch/Destroy/Replay, polls the bridge.
- **Scripts**: `pnpm demo:up` (build exporter, Camunda up, deploy BPMN/DMN, Vetra up), `pnpm demo:e2e`, `pnpm demo:reset`.

## Left to the builder

Visual design of editor/Bühne, exact German copy, hash canonicalisation details, polling intervals.

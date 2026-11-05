import type { DocumentModelGlobalState } from "document-model";

export const documentModel: DocumentModelGlobalState = {
  id: "amtsgedaechtnis/verfahrensakte",
  name: "Verfahrensakte",
  author: {
    name: "Powerhouse",
    website: "https://powerhouse.inc",
  },
  extension: ".akte",
  description:
    "Die Verfahrensakte einer Camunda-8-Prozessinstanz: jede Entscheidung mit Person, Zeitpunkt, Regel und vorherigem Zustand, hash-verkettet. \u00DCberlebt die L\u00F6schung in der Engine.",
  specifications: [
    {
      state: {
        local: {
          schema: "",
          examples: [],
          initialValue: "",
        },
        global: {
          schema:
            "enum VerfahrensStatus { ANGELEGT LAUFEND ABGESCHLOSSEN ABGELEHNT ABGEBROCHEN }\nenum AufgabenStatus { OFFEN ZUGEWIESEN ERLEDIGT }\n\ntype EngineReferenz {\n  processInstanceKey: String!\n  processDefinitionKey: String\n  bpmnProcessId: String!\n  version: Int\n  partitionId: Int!\n  tenantId: String\n}\n\ntype Variable {\n  id: OID!\n  name: String!\n  wert: String!\n  geaendertAm: DateTime!\n  logPosition: String!\n}\n\ntype RegelTreffer {\n  regelId: String!\n  regelIndex: Int!\n}\n\ntype RegelEingabe {\n  name: String!\n  wert: String!\n}\n\ntype Regelauswertung {\n  id: OID!\n  decisionId: String!\n  decisionName: String\n  decisionVersion: Int\n  ergebnis: String!\n  treffer: [RegelTreffer!]!\n  eingaben: [RegelEingabe!]!\n  ausgewertetAm: DateTime!\n  logPosition: String!\n}\n\ntype Aufgabe {\n  id: OID!\n  userTaskKey: String!\n  elementId: String!\n  name: String!\n  kandidatengruppen: [String!]!\n  regel: String\n  status: AufgabenStatus!\n  zugewiesenAn: String\n  erstelltAm: DateTime!\n  zustandBeiVorlage: String!\n}\n\ntype Entscheidung {\n  id: OID!\n  schritt: Int!\n  userTaskKey: String!\n  elementId: String!\n  aufgabe: String!\n  akteur: String!\n  rolle: String\n  entscheidung: String!\n  begruendung: String\n  regel: String\n  regelauswertungId: OID\n  vorherigerZustand: String!\n  vierAugenErfuellt: Boolean!\n  entschiedenAm: DateTime!\n  logPosition: String!\n  vorgaengerHash: String\n  hash: String!\n}\n\ntype Ereignis {\n  id: OID!\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}\n\ntype EngineLoeschung {\n  festgestelltAm: DateTime!\n  quelle: String!\n  hinweis: String\n}\n\ntype VerfahrensakteState {\n  aktenzeichen: String\n  vorhaben: String\n  status: VerfahrensStatus!\n  engine: EngineReferenz\n  eroeffnetAm: DateTime\n  abgeschlossenAm: DateTime\n  ergebnis: String\n  variablen: [Variable!]!\n  regelauswertungen: [Regelauswertung!]!\n  aufgaben: [Aufgabe!]!\n  entscheidungen: [Entscheidung!]!\n  ereignisse: [Ereignis!]!\n  engineLoeschung: EngineLoeschung\n}",
          examples: [],
          initialValue:
            '{"aktenzeichen": null, "vorhaben": null, "status": "ANGELEGT", "engine": null, "eroeffnetAm": null, "abgeschlossenAm": null, "ergebnis": null, "variablen": [], "regelauswertungen": [], "aufgaben": [], "entscheidungen": [], "ereignisse": [], "engineLoeschung": null}',
        },
      },
      modules: [
        {
          id: "engine-export",
          name: "engine-export",
          description:
            "Typed operations dispatched from the Zeebe exporter, one per engine record",
          operations: [
            {
              id: "open-case",
              name: "OPEN_CASE",
              description:
                "Opens the Verfahrensakte for a Camunda process instance (first exported record of the instance).",
              schema:
                "input OpenCaseInput {\n  processInstanceKey: String!\n  processDefinitionKey: String\n  bpmnProcessId: String!\n  version: Int\n  tenantId: String\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}",
              template:
                "Opens the Verfahrensakte for a Camunda process instance (first exported record of the instance).",
              reducer:
                'const eventId = `${action.input.partitionId}-${action.input.logPosition}`;\nif (state.ereignisse.some((e) => e.id === eventId)) return;\nstate.ereignisse.push({\n  id: eventId,\n  partitionId: action.input.partitionId,\n  logPosition: action.input.logPosition,\n  valueType: action.input.valueType,\n  intent: action.input.intent,\n  zeitpunkt: action.input.zeitpunkt,\n  zusammenfassung: action.input.zusammenfassung,\n});\nif (state.engine) return;\nstate.engine = {\n  processInstanceKey: action.input.processInstanceKey,\n  processDefinitionKey: action.input.processDefinitionKey ?? null,\n  bpmnProcessId: action.input.bpmnProcessId,\n  version: action.input.version ?? null,\n  partitionId: action.input.partitionId,\n  tenantId: action.input.tenantId ?? null,\n};\nstate.status = "LAUFEND";\nstate.eroeffnetAm = action.input.zeitpunkt;',
              errors: [],
              examples: [],
              scope: "global",
            },
            {
              id: "record-variable",
              name: "RECORD_VARIABLE",
              description:
                "Records a process variable as Zeebe wrote it (value is the JSON text).",
              schema:
                "input RecordVariableInput {\n  name: String!\n  wert: String!\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}",
              template:
                "Records a process variable as Zeebe wrote it (value is the JSON text).",
              reducer:
                'const eventId = `${action.input.partitionId}-${action.input.logPosition}`;\nif (state.ereignisse.some((e) => e.id === eventId)) return;\nstate.ereignisse.push({\n  id: eventId,\n  partitionId: action.input.partitionId,\n  logPosition: action.input.logPosition,\n  valueType: action.input.valueType,\n  intent: action.input.intent,\n  zeitpunkt: action.input.zeitpunkt,\n  zusammenfassung: action.input.zusammenfassung,\n});\nconst existing = state.variablen.find((v) => v.name === action.input.name);\nif (existing) {\n  existing.wert = action.input.wert;\n  existing.geaendertAm = action.input.zeitpunkt;\n  existing.logPosition = action.input.logPosition;\n} else {\n  state.variablen.push({\n    id: eventId,\n    name: action.input.name,\n    wert: action.input.wert,\n    geaendertAm: action.input.zeitpunkt,\n    logPosition: action.input.logPosition,\n  });\n}\nlet parsed: unknown = null;\ntry {\n  parsed = JSON.parse(action.input.wert);\n} catch {\n  parsed = null;\n}\nif (action.input.name === "aktenzeichen" && typeof parsed === "string") state.aktenzeichen = parsed;\nif (action.input.name === "vorhaben" && typeof parsed === "string") state.vorhaben = parsed;',
              errors: [],
              examples: [],
              scope: "global",
            },
            {
              id: "record-rule-evaluation",
              name: "RECORD_RULE_EVALUATION",
              description:
                "Records a DMN decision evaluation: inputs, matched rules and result.",
              schema:
                "input RecordRuleEvaluationTrefferInput {\n  regelId: String!\n  regelIndex: Int!\n}\n\ninput RecordRuleEvaluationEingabeInput {\n  name: String!\n  wert: String!\n}\n\ninput RecordRuleEvaluationInput {\n  id: OID!\n  decisionId: String!\n  decisionName: String\n  decisionVersion: Int\n  ergebnis: String!\n  treffer: [RecordRuleEvaluationTrefferInput!]!\n  eingaben: [RecordRuleEvaluationEingabeInput!]!\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}",
              template:
                "Records a DMN decision evaluation: inputs, matched rules and result.",
              reducer:
                "const eventId = `${action.input.partitionId}-${action.input.logPosition}`;\nif (state.ereignisse.some((e) => e.id === eventId)) return;\nstate.ereignisse.push({\n  id: eventId,\n  partitionId: action.input.partitionId,\n  logPosition: action.input.logPosition,\n  valueType: action.input.valueType,\n  intent: action.input.intent,\n  zeitpunkt: action.input.zeitpunkt,\n  zusammenfassung: action.input.zusammenfassung,\n});\nstate.regelauswertungen.push({\n  id: action.input.id,\n  decisionId: action.input.decisionId,\n  decisionName: action.input.decisionName ?? null,\n  decisionVersion: action.input.decisionVersion ?? null,\n  ergebnis: action.input.ergebnis,\n  treffer: action.input.treffer.map((t) => ({ regelId: t.regelId, regelIndex: t.regelIndex })),\n  eingaben: action.input.eingaben.map((e) => ({ name: e.name, wert: e.wert })),\n  ausgewertetAm: action.input.zeitpunkt,\n  logPosition: action.input.logPosition,\n});",
              errors: [],
              examples: [],
              scope: "global",
            },
            {
              id: "record-task-created",
              name: "RECORD_TASK_CREATED",
              description:
                "Records a user task presented to officials; snapshots the variables they see.",
              schema:
                "input RecordTaskCreatedInput {\n  userTaskKey: String!\n  elementId: String!\n  name: String!\n  kandidatengruppen: [String!]!\n  regel: String\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}",
              template:
                "Records a user task presented to officials; snapshots the variables they see.",
              reducer:
                'const eventId = `${action.input.partitionId}-${action.input.logPosition}`;\nif (state.ereignisse.some((e) => e.id === eventId)) return;\nstate.ereignisse.push({\n  id: eventId,\n  partitionId: action.input.partitionId,\n  logPosition: action.input.logPosition,\n  valueType: action.input.valueType,\n  intent: action.input.intent,\n  zeitpunkt: action.input.zeitpunkt,\n  zusammenfassung: action.input.zusammenfassung,\n});\nif (state.aufgaben.some((a) => a.userTaskKey === action.input.userTaskKey)) return;\nconst snapshot: Record<string, unknown> = {};\nfor (const v of state.variablen) {\n  try {\n    snapshot[v.name] = JSON.parse(v.wert);\n  } catch {\n    snapshot[v.name] = v.wert;\n  }\n}\nstate.aufgaben.push({\n  id: eventId,\n  userTaskKey: action.input.userTaskKey,\n  elementId: action.input.elementId,\n  name: action.input.name,\n  kandidatengruppen: [...action.input.kandidatengruppen],\n  regel: action.input.regel ?? null,\n  status: "OFFEN",\n  zugewiesenAn: null,\n  erstelltAm: action.input.zeitpunkt,\n  zustandBeiVorlage: JSON.stringify(snapshot),\n});',
              errors: [],
              examples: [],
              scope: "global",
            },
            {
              id: "record-task-assigned",
              name: "RECORD_TASK_ASSIGNED",
              description: "Records who a user task was assigned to.",
              schema:
                "input RecordTaskAssignedInput {\n  userTaskKey: String!\n  zugewiesenAn: String!\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}",
              template: "Records who a user task was assigned to.",
              reducer:
                'const aufgabe = state.aufgaben.find((a) => a.userTaskKey === action.input.userTaskKey);\nif (!aufgabe) throw new TaskNotFoundError(`Aufgabe ${action.input.userTaskKey} ist nicht in der Akte`);\nconst eventId = `${action.input.partitionId}-${action.input.logPosition}`;\nif (state.ereignisse.some((e) => e.id === eventId)) return;\nstate.ereignisse.push({\n  id: eventId,\n  partitionId: action.input.partitionId,\n  logPosition: action.input.logPosition,\n  valueType: action.input.valueType,\n  intent: action.input.intent,\n  zeitpunkt: action.input.zeitpunkt,\n  zusammenfassung: action.input.zusammenfassung,\n});\naufgabe.zugewiesenAn = action.input.zugewiesenAn;\nif (aufgabe.status === "OFFEN") aufgabe.status = "ZUGEWIESEN";',
              errors: [
                {
                  id: "task-not-found-assigned",
                  name: "TaskNotFoundError",
                  code: "TASK_NOT_FOUND",
                  description: "The user task is not in the record.",
                  template: "",
                },
              ],
              examples: [],
              scope: "global",
            },
            {
              id: "record-decision",
              name: "RECORD_DECISION",
              description:
                "Records an official's decision on a user task; seals it into the hash chain.",
              schema:
                "input RecordDecisionInput {\n  id: OID!\n  userTaskKey: String!\n  akteur: String!\n  entscheidung: String!\n  begruendung: String\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}",
              template:
                "Records an official's decision on a user task; seals it into the hash chain.",
              reducer:
                'const aufgabe = state.aufgaben.find((a) => a.userTaskKey === action.input.userTaskKey);\nif (!aufgabe) throw new TaskNotFoundError(`Aufgabe ${action.input.userTaskKey} ist nicht in der Akte`);\nif (!action.input.akteur.trim()) throw new MissingActorError("Eine Entscheidung braucht eine handelnde Person");\nconst eventId = `${action.input.partitionId}-${action.input.logPosition}`;\nif (state.ereignisse.some((e) => e.id === eventId)) return;\nstate.ereignisse.push({\n  id: eventId,\n  partitionId: action.input.partitionId,\n  logPosition: action.input.logPosition,\n  valueType: action.input.valueType,\n  intent: action.input.intent,\n  zeitpunkt: action.input.zeitpunkt,\n  zusammenfassung: action.input.zusammenfassung,\n});\nif (state.entscheidungen.some((e) => e.userTaskKey === action.input.userTaskKey)) return;\nconst vorgaenger = state.entscheidungen.at(-1);\nconst eintrag = {\n  id: action.input.id,\n  schritt: state.entscheidungen.length + 1,\n  userTaskKey: action.input.userTaskKey,\n  elementId: aufgabe.elementId,\n  aufgabe: aufgabe.name,\n  akteur: action.input.akteur,\n  rolle: aufgabe.kandidatengruppen[0] ?? null,\n  entscheidung: action.input.entscheidung,\n  begruendung: action.input.begruendung ?? null,\n  regel: aufgabe.regel ?? null,\n  regelauswertungId: state.regelauswertungen.at(-1)?.id ?? null,\n  vorherigerZustand: aufgabe.zustandBeiVorlage,\n  vierAugenErfuellt: !state.entscheidungen.some((e) => e.akteur === action.input.akteur),\n  entschiedenAm: action.input.zeitpunkt,\n  logPosition: action.input.logPosition,\n  vorgaengerHash: vorgaenger?.hash ?? null,\n};\nstate.entscheidungen.push({ ...eintrag, hash: entscheidungHash(eintrag) });\naufgabe.status = "ERLEDIGT";\naufgabe.zugewiesenAn = action.input.akteur;',
              errors: [
                {
                  id: "task-not-found-decision",
                  name: "TaskNotFoundError",
                  code: "TASK_NOT_FOUND",
                  description: "The user task is not in the record.",
                  template: "",
                },
                {
                  id: "missing-actor",
                  name: "MissingActorError",
                  code: "MISSING_ACTOR",
                  description: "A decision without an acting person.",
                  template: "",
                },
              ],
              examples: [],
              scope: "global",
            },
            {
              id: "close-case",
              name: "CLOSE_CASE",
              description:
                "Records the end of the process instance and its outcome.",
              schema:
                "input CloseCaseInput {\n  status: VerfahrensStatus!\n  ergebnis: String\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}",
              template:
                "Records the end of the process instance and its outcome.",
              reducer:
                "const eventId = `${action.input.partitionId}-${action.input.logPosition}`;\nif (state.ereignisse.some((e) => e.id === eventId)) return;\nstate.ereignisse.push({\n  id: eventId,\n  partitionId: action.input.partitionId,\n  logPosition: action.input.logPosition,\n  valueType: action.input.valueType,\n  intent: action.input.intent,\n  zeitpunkt: action.input.zeitpunkt,\n  zusammenfassung: action.input.zusammenfassung,\n});\nstate.status = action.input.status;\nstate.abgeschlossenAm = action.input.zeitpunkt;\nstate.ergebnis = action.input.ergebnis ?? null;",
              errors: [],
              examples: [],
              scope: "global",
            },
            {
              id: "record-engine-event",
              name: "RECORD_ENGINE_EVENT",
              description:
                "Records any other exported engine record in the timeline.",
              schema:
                "input RecordEngineEventInput {\n  partitionId: Int!\n  logPosition: String!\n  valueType: String!\n  intent: String!\n  zeitpunkt: DateTime!\n  zusammenfassung: String!\n}",
              template:
                "Records any other exported engine record in the timeline.",
              reducer:
                "const eventId = `${action.input.partitionId}-${action.input.logPosition}`;\nif (state.ereignisse.some((e) => e.id === eventId)) return;\nstate.ereignisse.push({\n  id: eventId,\n  partitionId: action.input.partitionId,\n  logPosition: action.input.logPosition,\n  valueType: action.input.valueType,\n  intent: action.input.intent,\n  zeitpunkt: action.input.zeitpunkt,\n  zusammenfassung: action.input.zusammenfassung,\n});",
              errors: [],
              examples: [],
              scope: "global",
            },
            {
              id: "record-engine-deletion",
              name: "RECORD_ENGINE_DELETION",
              description:
                "Records that the engine no longer has the process instance (deleted on purpose, by TTL or by request).",
              schema:
                "input RecordEngineDeletionInput {\n  festgestelltAm: DateTime!\n  quelle: String!\n  hinweis: String\n}",
              template:
                "Records that the engine no longer has the process instance (deleted on purpose, by TTL or by request).",
              reducer:
                "if (state.engineLoeschung) return;\nstate.engineLoeschung = {\n  festgestelltAm: action.input.festgestelltAm,\n  quelle: action.input.quelle,\n  hinweis: action.input.hinweis ?? null,\n};",
              errors: [],
              examples: [],
              scope: "global",
            },
          ],
        },
      ],
      version: 1,
      changeLog: [],
    },
  ],
};

/**
 * Zeebe record → typed Verfahrensakte action. Pure: the same record and the
 * same Akte context always give the same actions. The exporter ships raw
 * `record.toJson()`; this is where a record becomes a business fact.
 *
 * Idempotency lives in the reducers (partitionId + logPosition); the
 * translator only decides *what* a record means.
 */
import {
  closeCase,
  openCase,
  recordDecision,
  recordEngineDeletion,
  recordEngineEvent,
  recordRuleEvaluation,
  recordTaskAssigned,
  recordTaskCreated,
  recordVariable,
  type VerfahrensakteAction,
} from "document-models/verfahrensakte/v1";

export type ZeebeRecord = {
  partitionId: number;
  position: number;
  key: number;
  timestamp: number;
  valueType: string;
  intent: string;
  recordType: string;
  rejectionType?: string;
  value: Record<string, unknown>;
};

/** What the translator may read from the Akte as it stands. */
export type AkteContext = {
  variablen: { name: string; wert: string }[];
  entscheidungen: { entscheidung: string }[];
};

export const EMPTY_CONTEXT: AkteContext = { variablen: [], entscheidungen: [] };

function str(v: unknown): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "bigint")
    return String(v);
  return JSON.stringify(v);
}

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function truncate(text: string, max = 80): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Zeebe uses -1 for "none". */
function keyOf(v: unknown): string | null {
  const s = str(v);
  return s === null || s === "-1" ? null : s;
}

/** The process instance a record belongs to, or null (deployments, …). */
export function processInstanceKeyOf(r: ZeebeRecord): string | null {
  const v = r.value;
  if (r.valueType === "HISTORY_DELETION")
    return v.resourceType === "PROCESS_INSTANCE" ? keyOf(v.resourceKey) : null;
  if (r.valueType === "PROCESS_INSTANCE" && v.bpmnElementType === "PROCESS")
    return keyOf(v.processInstanceKey) ?? keyOf(r.key);
  return keyOf(v.processInstanceKey);
}

export function bpmnProcessIdOf(r: ZeebeRecord): string | null {
  return str(r.value.bpmnProcessId) ?? str(r.value.processId);
}

function event(r: ZeebeRecord, zusammenfassung: string) {
  return {
    partitionId: r.partitionId,
    logPosition: String(r.position),
    valueType: r.valueType,
    intent: r.intent,
    zeitpunkt: new Date(r.timestamp).toISOString(),
    zusammenfassung,
  };
}

/** Reads `a.b.c` from the Akte's variables (values are JSON text). */
export function variableAt(ctx: AkteContext, path: string): unknown {
  const [name, ...rest] = path.split(".");
  const v = ctx.variablen.find((x) => x.name === name);
  if (!v) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(v.wert);
  } catch {
    value = v.wert;
  }
  for (const p of rest) value = obj(value)[p];
  return value;
}

/** "Prüfung nach {verfahrensart.rechtsgrundlage}" → "Prüfung nach § 63 BauO Bln". */
export function resolveTemplate(template: string, ctx: AkteContext): string {
  return template.replace(/\{([\w.]+)\}/g, (_m, path: string) => {
    const v = variableAt(ctx, path);
    return str(v) ?? `{${path}}`;
  });
}

const ELEMENT_LABEL: Record<string, string> = {
  START_EVENT: "Startereignis",
  END_EVENT: "Endereignis",
  USER_TASK: "Benutzeraufgabe",
  BUSINESS_RULE_TASK: "Regelaufgabe",
  EXCLUSIVE_GATEWAY: "Gateway",
  SERVICE_TASK: "Serviceaufgabe",
};

const INTENT_LABEL: Record<string, string> = {
  ELEMENT_ACTIVATED: "aktiviert",
  ELEMENT_COMPLETED: "abgeschlossen",
  ELEMENT_TERMINATED: "abgebrochen",
};

function taskTitle(v: Record<string, unknown>): string {
  const headers = obj(v.customHeaders);
  return str(v.name) ?? str(headers.titel) ?? str(v.elementId) ?? "Aufgabe";
}

function decisionOf(v: Record<string, unknown>): string {
  const action = str(v.action);
  if (action && action !== "complete" && action !== "completion") return action;
  return str(obj(v.variables).entscheidung) ?? "erledigt";
}

function closeOutcome(ctx: AkteContext) {
  const rejected = ctx.entscheidungen.some(
    (e) => e.entscheidung === "ablehnen",
  );
  const ergebnis = variableAt(ctx, "ergebnis");
  return {
    status: rejected ? ("ABGELEHNT" as const) : ("ABGESCHLOSSEN" as const),
    ergebnis:
      typeof ergebnis === "string"
        ? ergebnis
        : rejected
          ? "Antrag abgelehnt"
          : "Verfahren abgeschlossen",
  };
}

function isDeletionRecord(r: ZeebeRecord): boolean {
  return r.valueType === "HISTORY_DELETION" && r.intent === "DELETED";
}

/** The actions one record means. Most records mean one; noise means none. */
export function translate(
  r: ZeebeRecord,
  ctx: AkteContext = EMPTY_CONTEXT,
): VerfahrensakteAction[] {
  if (r.recordType !== "EVENT") return [];
  if (r.rejectionType && r.rejectionType !== "NULL_VAL") return [];
  const pik = processInstanceKeyOf(r);
  if (!pik) return [];
  const v = r.value;

  if (isDeletionRecord(r)) {
    const at = new Date(r.timestamp).toISOString();
    return [
      recordEngineEvent(
        event(r, "Engine: Instanz und Historie gelöscht (HISTORY_DELETION)"),
      ),
      recordEngineDeletion({
        festgestelltAm: at,
        quelle: `Zeebe-Record ${r.valueType}.${r.intent} an Position ${r.position} (Exporter)`,
        hinweis:
          "Camunda hat die Instanz unwiderruflich gelöscht. Diese Akte bleibt bestehen.",
      }),
    ];
  }

  switch (r.valueType) {
    case "PROCESS_INSTANCE": {
      const type = str(v.bpmnElementType) ?? "";
      const elementId = str(v.elementId) ?? "";
      if (type === "PROCESS") {
        if (r.intent === "ELEMENT_ACTIVATING") {
          const bpmnProcessId = str(v.bpmnProcessId) ?? "unbekannt";
          const version = num(v.version);
          return [
            openCase({
              processInstanceKey: pik,
              processDefinitionKey: keyOf(v.processDefinitionKey),
              bpmnProcessId,
              version,
              tenantId: str(v.tenantId),
              ...event(
                r,
                `Verfahren eröffnet (${bpmnProcessId}${version === null ? "" : ` v${version}`})`,
              ),
            }),
          ];
        }
        if (r.intent === "ELEMENT_COMPLETED") {
          const outcome = closeOutcome(ctx);
          return [
            closeCase({
              ...outcome,
              ...event(r, `Verfahren beendet: ${outcome.ergebnis}`),
            }),
          ];
        }
        if (r.intent === "ELEMENT_TERMINATED") {
          return [
            closeCase({
              status: "ABGEBROCHEN",
              ergebnis: "Instanz in der Engine abgebrochen",
              ...event(r, "Verfahren abgebrochen"),
            }),
          ];
        }
        return [];
      }
      const intent = INTENT_LABEL[r.intent];
      if (!intent || type === "SEQUENCE_FLOW") return [];
      const label = ELEMENT_LABEL[type] ?? type;
      return [recordEngineEvent(event(r, `${label} ${elementId} ${intent}`))];
    }

    case "VARIABLE": {
      if (r.intent !== "CREATED" && r.intent !== "UPDATED") return [];
      // Task-local variables stay in the engine; the Akte keeps process scope.
      if (keyOf(v.scopeKey) !== pik) return [];
      const name = str(v.name) ?? "?";
      const wert =
        typeof v.value === "string" ? v.value : JSON.stringify(v.value);
      return [
        recordVariable({
          name,
          wert,
          ...event(r, `Variable ${name} = ${truncate(wert)}`),
        }),
      ];
    }

    case "DECISION_EVALUATION": {
      if (r.intent !== "EVALUATED") return [];
      const decisionId = str(v.decisionId) ?? "?";
      const evaluated = arr(v.evaluatedDecisions).map(obj);
      const own =
        evaluated.find((d) => d.decisionId === decisionId) ?? evaluated.at(-1);
      const treffer = arr(own?.matchedRules)
        .map(obj)
        .map((m) => ({
          regelId: str(m.ruleId) ?? "?",
          regelIndex: num(m.ruleIndex) ?? 0,
        }));
      const eingaben = arr(own?.evaluatedInputs)
        .map(obj)
        .map((i) => ({
          name: str(i.inputName) ?? str(i.inputId) ?? "?",
          wert: str(i.inputValue) ?? "null",
        }));
      const ergebnis = str(v.decisionOutput) ?? "null";
      const decisionName = str(v.decisionName);
      return [
        recordRuleEvaluation({
          id: `dmn-${r.key}`,
          decisionId,
          decisionName,
          decisionVersion: num(v.decisionVersion),
          ergebnis,
          treffer,
          eingaben,
          ...event(
            r,
            `Regel ${decisionName ?? decisionId} ausgewertet → ${truncate(ergebnis)}`,
          ),
        }),
      ];
    }

    case "USER_TASK": {
      const userTaskKey = keyOf(v.userTaskKey) ?? String(r.key);
      const titel = taskTitle(v);
      if (r.intent === "CREATED") {
        const headers = obj(v.customHeaders);
        const regel = str(headers.regel);
        const groups = arr(v.candidateGroupsList)
          .map(str)
          .filter((g): g is string => g !== null);
        return [
          recordTaskCreated({
            userTaskKey,
            elementId: str(v.elementId) ?? "?",
            name: titel,
            kandidatengruppen: groups,
            regel: regel === null ? null : resolveTemplate(regel, ctx),
            ...event(
              r,
              `Aufgabe vorgelegt: ${titel}${groups.length ? ` (${groups.join(", ")})` : ""}`,
            ),
          }),
        ];
      }
      if (r.intent === "ASSIGNED") {
        const assignee = str(v.assignee);
        if (!assignee) return [];
        return [
          recordTaskAssigned({
            userTaskKey,
            zugewiesenAn: assignee,
            ...event(r, `${titel} zugewiesen an ${assignee}`),
          }),
        ];
      }
      if (r.intent === "COMPLETED") {
        const akteur = str(v.assignee) ?? "unbekannt";
        const entscheidung = decisionOf(v);
        return [
          recordDecision({
            id: `ent-${userTaskKey}`,
            userTaskKey,
            akteur,
            entscheidung,
            begruendung: str(obj(v.variables).begruendung),
            ...event(r, `${akteur}: ${entscheidung} — ${titel}`),
          }),
        ];
      }
      return [];
    }

    case "INCIDENT": {
      if (r.intent !== "CREATED") return [];
      return [
        recordEngineEvent(
          event(r, `Störung: ${truncate(str(v.errorMessage) ?? "unbekannt")}`),
        ),
      ];
    }

    default:
      return [];
  }
}

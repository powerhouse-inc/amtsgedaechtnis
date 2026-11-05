import { describe, expect, it } from "vitest";
import {
  processInstanceKeyOf,
  resolveTemplate,
  translate,
  variableAt,
  type ZeebeRecord,
} from "./translate.js";

const rec = (
  over: Partial<ZeebeRecord> & { value?: Record<string, unknown> },
): ZeebeRecord => ({
  partitionId: 1,
  position: 1,
  key: 10,
  timestamp: Date.UTC(2026, 10, 5),
  valueType: "USER_TASK",
  intent: "CREATED",
  recordType: "EVENT",
  rejectionType: "NULL_VAL",
  ...over,
  value: { processInstanceKey: 7, ...(over.value ?? {}) },
});

const ctx = {
  variablen: [
    {
      name: "verfahrensart",
      wert: JSON.stringify({ rechtsgrundlage: "§ 63 BauO Bln" }),
    },
    { name: "ergebnis", wert: '"Baugenehmigung erteilt"' },
    { name: "text", wert: "kein json" },
  ],
  entscheidungen: [{ entscheidung: "freigeben" }],
};

describe("translate", () => {
  it("resolves rule templates from Akte variables", () => {
    expect(variableAt(ctx, "verfahrensart.rechtsgrundlage")).toBe(
      "§ 63 BauO Bln",
    );
    expect(variableAt(ctx, "text")).toBe("kein json");
    expect(variableAt(ctx, "fehlt")).toBeUndefined();
    expect(
      resolveTemplate(
        "Prüfung nach {verfahrensart.rechtsgrundlage}, {x.y}",
        ctx,
      ),
    ).toBe("Prüfung nach § 63 BauO Bln, {x.y}");
  });

  it("reads titel and regel from the task's custom headers", () => {
    const [a] = translate(
      rec({
        value: {
          userTaskKey: 5,
          elementId: "pruefung",
          candidateGroupsList: ["bauaufsicht"],
          customHeaders: {
            titel: "Bauordnungsrechtliche Prüfung",
            regel: "{verfahrensart.rechtsgrundlage}",
          },
        },
      }),
      ctx,
    );
    expect(a.type).toBe("RECORD_TASK_CREATED");
    expect(a.input).toMatchObject({
      name: "Bauordnungsrechtliche Prüfung",
      regel: "§ 63 BauO Bln",
      kandidatengruppen: ["bauaufsicht"],
    });
  });

  it("takes the decision from the completion action, else the variable", () => {
    const withAction = translate(
      rec({
        intent: "COMPLETED",
        value: { userTaskKey: 5, assignee: "a", action: "freigeben" },
      }),
    )[0];
    expect(withAction.input).toMatchObject({
      entscheidung: "freigeben",
      akteur: "a",
    });
    const plain = translate(
      rec({
        intent: "COMPLETED",
        value: {
          userTaskKey: 5,
          action: "complete",
          variables: { entscheidung: "ablehnen" },
        },
      }),
    )[0];
    expect(plain.input).toMatchObject({
      entscheidung: "ablehnen",
      akteur: "unbekannt",
    });
    expect(
      translate(rec({ intent: "COMPLETED", value: { userTaskKey: 5 } }))[0]
        .input,
    ).toMatchObject({ entscheidung: "erledigt" });
  });

  it("closes with the outcome the Akte knows", () => {
    const close = (c = ctx) =>
      translate(
        rec({
          valueType: "PROCESS_INSTANCE",
          intent: "ELEMENT_COMPLETED",
          key: 7,
          value: { bpmnElementType: "PROCESS" },
        }),
        c,
      )[0].input;
    expect(close()).toMatchObject({
      status: "ABGESCHLOSSEN",
      ergebnis: "Baugenehmigung erteilt",
    });
    expect(
      close({ variablen: [], entscheidungen: [{ entscheidung: "ablehnen" }] }),
    ).toMatchObject({
      status: "ABGELEHNT",
      ergebnis: "Antrag abgelehnt",
    });
    expect(close({ variablen: [], entscheidungen: [] })).toMatchObject({
      ergebnis: "Verfahren abgeschlossen",
    });
    expect(
      translate(
        rec({
          valueType: "PROCESS_INSTANCE",
          intent: "ELEMENT_TERMINATED",
          value: { bpmnElementType: "PROCESS" },
        }),
      )[0].input,
    ).toMatchObject({ status: "ABGEBROCHEN" });
  });

  it("ignores noise", () => {
    expect(translate(rec({ recordType: "COMMAND" }))).toEqual([]);
    expect(translate(rec({ rejectionType: "INVALID_STATE" }))).toEqual([]);
    expect(translate(rec({ value: { processInstanceKey: -1 } }))).toEqual([]);
    expect(
      translate(rec({ intent: "ASSIGNED", value: { userTaskKey: 5 } })),
    ).toEqual([]);
    expect(translate(rec({ intent: "CANCELED" }))).toEqual([]);
    expect(
      translate(
        rec({
          valueType: "VARIABLE",
          value: { scopeKey: 99, name: "x", value: "1" },
        }),
      ),
    ).toEqual([]);
    expect(
      translate(rec({ valueType: "VARIABLE", intent: "DELETED" })),
    ).toEqual([]);
    expect(
      translate(
        rec({
          valueType: "PROCESS_INSTANCE",
          intent: "SEQUENCE_FLOW_TAKEN",
          value: { bpmnElementType: "SEQUENCE_FLOW" },
        }),
      ),
    ).toEqual([]);
    expect(
      translate(
        rec({
          valueType: "PROCESS_INSTANCE",
          intent: "ELEMENT_ACTIVATED",
          value: { bpmnElementType: "PROCESS" },
        }),
      ),
    ).toEqual([]);
    expect(
      translate(rec({ valueType: "DECISION_EVALUATION", intent: "FAILED" })),
    ).toEqual([]);
    expect(
      translate(rec({ valueType: "INCIDENT", intent: "RESOLVED" })),
    ).toEqual([]);
    expect(translate(rec({ valueType: "JOB" }))).toEqual([]);
  });

  it("records incidents and element steps in the timeline", () => {
    expect(
      translate(
        rec({ valueType: "INCIDENT", value: { errorMessage: "kaputt" } }),
      )[0].input,
    ).toMatchObject({
      zusammenfassung: "Störung: kaputt",
    });
    expect(
      translate(
        rec({
          valueType: "PROCESS_INSTANCE",
          intent: "ELEMENT_COMPLETED",
          value: { bpmnElementType: "USER_TASK", elementId: "t" },
        }),
      )[0].input,
    ).toMatchObject({ zusammenfassung: "Benutzeraufgabe t abgeschlossen" });
  });

  it("maps the deletion record to the instance it deleted", () => {
    const del = rec({
      valueType: "HISTORY_DELETION",
      intent: "DELETED",
      key: 42,
      value: {
        resourceType: "PROCESS_INSTANCE",
        resourceKey: 42,
        processId: "baugenehmigung",
      },
    });
    del.value.processInstanceKey = undefined;
    expect(processInstanceKeyOf(del)).toBe("42");
    expect(translate(del).map((a) => a.type)).toEqual([
      "RECORD_ENGINE_EVENT",
      "RECORD_ENGINE_DELETION",
    ]);
    expect(
      processInstanceKeyOf({
        ...del,
        value: { resourceType: "DECISION_INSTANCE", resourceKey: 1 },
      }),
    ).toBeNull();
  });
});

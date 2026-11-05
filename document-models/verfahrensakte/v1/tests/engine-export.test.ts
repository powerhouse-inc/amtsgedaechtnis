import {
  closeCase,
  isVerfahrensakteDocument,
  openCase,
  recordDecision,
  recordEngineDeletion,
  recordEngineEvent,
  recordRuleEvaluation,
  recordTaskAssigned,
  recordTaskCreated,
  recordVariable,
  reducer,
  utils,
  type VerfahrensakteDocument,
} from "document-models/verfahrensakte/v1";
import { describe, expect, it } from "vitest";
import {
  entscheidungHash,
  verifyChain,
  webCryptoSha256,
} from "../../../../lib/akte-hash.js";

let pos = 100;
const ev = (valueType: string, intent: string, zusammenfassung = "") => ({
  partitionId: 1,
  logPosition: String(++pos),
  valueType,
  intent,
  zeitpunkt: new Date(Date.UTC(2026, 10, 5, 9, 0, pos % 60)).toISOString(),
  zusammenfassung,
});

const open = () =>
  openCase({
    processInstanceKey: "2251799813685251",
    processDefinitionKey: "2251799813685249",
    bpmnProcessId: "baugenehmigung",
    version: 1,
    tenantId: "<default>",
    ...ev("PROCESS_INSTANCE", "ELEMENT_ACTIVATED", "Verfahren eröffnet"),
  });

const variable = (name: string, value: unknown) =>
  recordVariable({
    name,
    wert: JSON.stringify(value),
    ...ev("VARIABLE", "CREATED"),
  });

const task = (key: string, name: string, group: string, regel?: string) =>
  recordTaskCreated({
    userTaskKey: key,
    elementId: `task_${key}`,
    name,
    kandidatengruppen: [group],
    regel: regel ?? null,
    ...ev("USER_TASK", "CREATED"),
  });

const decide = (key: string, akteur: string, entscheidung = "freigeben") =>
  recordDecision({
    id: `d-${key}`,
    userTaskKey: key,
    akteur,
    entscheidung,
    begruendung: `Begründung ${key}`,
    ...ev("USER_TASK", "COMPLETED"),
  });

function apply(
  doc: VerfahrensakteDocument,
  ...actions: Parameters<typeof reducer>[1][]
) {
  return actions.reduce((d, a) => reducer(d, a), doc);
}

function fullChain() {
  return apply(
    utils.createDocument(),
    open(),
    variable("aktenzeichen", "BA-2026-04471"),
    variable("vorhaben", "Neubau Kita"),
    variable("gebaeudeklasse", 3),
    recordRuleEvaluation({
      id: "dmn-1",
      decisionId: "verfahrensart",
      decisionName: "Verfahrensart bestimmen",
      decisionVersion: 1,
      ergebnis: JSON.stringify({ rechtsgrundlage: "§ 63 BauO Bln" }),
      treffer: [{ regelId: "regel-gk1-3", regelIndex: 1 }],
      eingaben: [{ name: "gebaeudeklasse", wert: "3" }],
      ...ev("DECISION_EVALUATION", "EVALUATED"),
    }),
    task("1", "Vollständigkeitsprüfung", "sachbearbeitung", "Vollständigkeit"),
    recordTaskAssigned({
      userTaskKey: "1",
      zugewiesenAn: "sabine.kuehn",
      ...ev("USER_TASK", "ASSIGNED"),
    }),
    decide("1", "sabine.kuehn"),
    variable("vollstaendig", true),
    task("2", "Bauordnungsrechtliche Prüfung", "bauaufsicht", "§ 63 BauO Bln"),
    decide("2", "tarek.okafor"),
    task("3", "Bescheidfreigabe", "amtsleitung", "Vier-Augen-Prinzip"),
    decide("3", "miriam.hoffmann"),
    closeCase({
      status: "ABGESCHLOSSEN",
      ergebnis: "Baugenehmigung erteilt",
      ...ev("PROCESS_INSTANCE", "ELEMENT_COMPLETED"),
    }),
  );
}

describe("EngineExportOperations", () => {
  it("builds the full three-approver chain", () => {
    const doc = fullChain();
    expect(isVerfahrensakteDocument(doc)).toBe(true);
    expect(doc.operations.global.every((o) => !o.error)).toBe(true);
    const s = doc.state.global;
    expect(s.status).toBe("ABGESCHLOSSEN");
    expect(s.ergebnis).toBe("Baugenehmigung erteilt");
    expect(s.aktenzeichen).toBe("BA-2026-04471");
    expect(s.vorhaben).toBe("Neubau Kita");
    expect(s.engine?.processInstanceKey).toBe("2251799813685251");
    expect(s.entscheidungen.map((e) => [e.schritt, e.akteur])).toEqual([
      [1, "sabine.kuehn"],
      [2, "tarek.okafor"],
      [3, "miriam.hoffmann"],
    ]);
    const [e1, e2] = s.entscheidungen;
    expect(e1.regel).toBe("Vollständigkeit");
    expect(e1.rolle).toBe("sachbearbeitung");
    expect(e1.regelauswertungId).toBe("dmn-1");
    expect(e1.vorgaengerHash).toBeNull();
    expect(e2.vorgaengerHash).toBe(e1.hash);
    // prior state: what the official saw when the task was presented
    expect(JSON.parse(e1.vorherigerZustand)).toEqual({
      aktenzeichen: "BA-2026-04471",
      vorhaben: "Neubau Kita",
      gebaeudeklasse: 3,
    });
    expect(JSON.parse(e2.vorherigerZustand)).toMatchObject({
      vollstaendig: true,
    });
    expect(s.aufgaben.every((a) => a.status === "ERLEDIGT")).toBe(true);
    expect(s.regelauswertungen[0].treffer[0].regelId).toBe("regel-gk1-3");
  });

  it("seals each decision so that WebCrypto can re-verify the chain", async () => {
    const entries = fullChain().state.global.entscheidungen;
    for (const e of entries) {
      const { hash, ...rest } = e;
      expect(entscheidungHash(rest)).toBe(hash);
    }
    await expect(verifyChain(entries, webCryptoSha256)).resolves.toEqual({
      ok: true,
      count: 3,
    });
    const tampered = entries.map((e) =>
      e.schritt === 2 ? { ...e, akteur: "jemand.anderes" } : e,
    );
    await expect(verifyChain(tampered, webCryptoSha256)).resolves.toEqual({
      ok: false,
      schritt: 2,
      reason: "hash",
    });
    const relinked = entries.map((e) =>
      e.schritt === 3 ? { ...e, vorgaengerHash: "00" } : e,
    );
    await expect(verifyChain(relinked, webCryptoSha256)).resolves.toMatchObject(
      { ok: false, schritt: 3, reason: "link" },
    );
  });

  it("is idempotent: replaying the same log positions changes nothing", () => {
    let doc = utils.createDocument();
    const o = open();
    const v = variable("aktenzeichen", "BA-1");
    const t = task("9", "Prüfung", "bauaufsicht");
    const a = recordTaskAssigned({
      userTaskKey: "9",
      zugewiesenAn: "x",
      ...ev("USER_TASK", "ASSIGNED"),
    });
    const d = decide("9", "x");
    const c = closeCase({ status: "ABGELEHNT", ...ev("PI", "COMPLETED") });
    const r = recordEngineEvent(ev("PROCESS_INSTANCE", "ELEMENT_ACTIVATED"));
    const rule = recordRuleEvaluation({
      id: "r1",
      decisionId: "d",
      ergebnis: "{}",
      treffer: [],
      eingaben: [],
      ...ev("DECISION_EVALUATION", "EVALUATED"),
    });
    doc = apply(doc, o, v, t, a, d, c, r, rule);
    const once = doc.state.global;
    doc = apply(doc, o, v, t, a, d, c, r, rule);
    expect(doc.state.global).toEqual(once);
    expect(once.ereignisse).toHaveLength(8);
    expect(once.ergebnis).toBeNull();
    expect(once.engine?.version).toBe(1);
  });

  it("ignores a second OPEN_CASE and a second decision for the same task", () => {
    const doc = apply(
      utils.createDocument(),
      open(),
      openCase({
        processInstanceKey: "other",
        bpmnProcessId: "x",
        ...ev("PROCESS_INSTANCE", "ELEMENT_ACTIVATED"),
      }),
      task("1", "A", "g"),
      task("1", "A again", "g"),
      decide("1", "a"),
      recordDecision({
        id: "again",
        userTaskKey: "1",
        akteur: "b",
        entscheidung: "ablehnen",
        ...ev("USER_TASK", "COMPLETED"),
      }),
    );
    const s = doc.state.global;
    expect(s.engine?.processInstanceKey).toBe("2251799813685251");
    expect(s.aufgaben).toHaveLength(1);
    expect(s.entscheidungen).toHaveLength(1);
    expect(s.entscheidungen[0].begruendung).toBe("Begründung 1");
  });

  it("flags a decision by someone who already decided (four eyes)", () => {
    const s = apply(
      utils.createDocument(),
      open(),
      task("1", "Prüfung", "bauaufsicht"),
      decide("1", "tarek.okafor"),
      task("2", "Freigabe", "amtsleitung"),
      decide("2", "tarek.okafor"),
    ).state.global;
    expect(s.entscheidungen.map((e) => e.vierAugenErfuellt)).toEqual([
      true,
      false,
    ]);
  });

  it("keeps a non-JSON variable as text and tolerates it in snapshots", () => {
    const s = apply(
      utils.createDocument(),
      open(),
      recordVariable({
        name: "aktenzeichen",
        wert: "kein json",
        ...ev("V", "C"),
      }),
      recordVariable({ name: "aktenzeichen", wert: '"BA-7"', ...ev("V", "U") }),
      task("1", "A", "g"),
    ).state.global;
    expect(s.variablen).toHaveLength(1);
    expect(s.aktenzeichen).toBe("BA-7");
    expect(JSON.parse(s.aufgaben[0].zustandBeiVorlage)).toEqual({
      aktenzeichen: "BA-7",
    });
    const raw = apply(
      utils.createDocument(),
      recordVariable({ name: "notiz", wert: "{kaputt", ...ev("V", "C") }),
      task("1", "A", "g"),
    ).state.global;
    expect(JSON.parse(raw.aufgaben[0].zustandBeiVorlage)).toEqual({
      notiz: "{kaputt",
    });
    expect(raw.aufgaben[0].regel).toBeNull();
  });

  it("rejects assignment and decision for an unknown task", () => {
    const doc = apply(
      utils.createDocument(),
      recordTaskAssigned({
        userTaskKey: "nope",
        zugewiesenAn: "x",
        ...ev("USER_TASK", "ASSIGNED"),
      }),
      decide("nope", "x"),
    );
    const [a, d] = doc.operations.global;
    expect(a.error).toContain("nope");
    expect(d.error).toContain("nope");
    expect(doc.state.global.ereignisse).toHaveLength(0);
  });

  it("rejects a decision without an acting person", () => {
    const doc = apply(
      utils.createDocument(),
      task("1", "A", "g"),
      decide("1", "  "),
    );
    expect(doc.operations.global[1].error).toContain("handelnde Person");
    expect(doc.state.global.entscheidungen).toHaveLength(0);
  });

  it("records the engine forgetting once", () => {
    const doc = apply(
      fullChain(),
      recordEngineDeletion({
        festgestelltAm: "2026-11-05T10:00:00.000Z",
        quelle: "POST /v2/process-instances/{key}/deletion",
        hinweis: "Operate: 404",
      }),
      recordEngineDeletion({
        festgestelltAm: "2026-11-06T10:00:00.000Z",
        quelle: "again",
      }),
    );
    expect(doc.state.global.engineLoeschung).toEqual({
      festgestelltAm: "2026-11-05T10:00:00.000Z",
      quelle: "POST /v2/process-instances/{key}/deletion",
      hinweis: "Operate: 404",
    });
    expect(doc.state.global.entscheidungen).toHaveLength(3);
  });

  it("assigning keeps a task's status once it moved on", () => {
    const s = apply(
      utils.createDocument(),
      task("1", "A", "g"),
      recordTaskAssigned({
        userTaskKey: "1",
        zugewiesenAn: "a",
        ...ev("USER_TASK", "ASSIGNED"),
      }),
      recordTaskAssigned({
        userTaskKey: "1",
        zugewiesenAn: "b",
        ...ev("USER_TASK", "ASSIGNED"),
      }),
    ).state.global;
    expect(s.aufgaben[0]).toMatchObject({
      status: "ZUGEWIESEN",
      zugewiesenAn: "b",
    });
  });
  it("fills absent optional fields with null", () => {
    const s = apply(
      utils.createDocument(),
      openCase({
        processInstanceKey: "1",
        bpmnProcessId: "p",
        ...ev("PROCESS_INSTANCE", "ELEMENT_ACTIVATED"),
      }),
      recordTaskCreated({
        userTaskKey: "1",
        elementId: "t",
        name: "A",
        kandidatengruppen: [],
        ...ev("USER_TASK", "CREATED"),
      }),
      recordDecision({
        id: "d",
        userTaskKey: "1",
        akteur: "a",
        entscheidung: "freigeben",
        ...ev("USER_TASK", "COMPLETED"),
      }),
      recordEngineDeletion({
        festgestelltAm: "2026-11-05T10:00:00.000Z",
        quelle: "q",
      }),
    ).state.global;
    expect(s.engine).toMatchObject({
      processDefinitionKey: null,
      version: null,
      tenantId: null,
    });
    expect(s.entscheidungen[0]).toMatchObject({
      rolle: null,
      begruendung: null,
      regel: null,
      regelauswertungId: null,
    });
    expect(s.engineLoeschung?.hinweis).toBeNull();
  });
});

import {
  reducer as noteReducer,
  utils as noteUtils,
} from "@powerhousedao/knowledge-note/document-models/knowledge-note";
import {
  reducer as sourceReducer,
  utils as sourceUtils,
} from "@powerhousedao/knowledge-note/document-models/source";
import { describe, expect, it } from "vitest";
import { akte, ENTSCHEIDUNG_1, ENTSCHEIDUNG_2 } from "./fixture.js";
import {
  AUTOR,
  decisionStatus,
  notizAnlegen,
  notizSchluessel,
  notizTitel,
  offeneEntscheidungen,
  quelleAnlegen,
  quellenStatus,
  quellenStatusSoll,
  quelleTitel,
} from "./notiz.js";

describe("Entscheidung → Wissensnotiz", () => {
  it("is accepted by the knowledge-note reducer and lands IN_REVIEW", () => {
    const plan = notizAnlegen("akte-1", "quelle-1", akte(), ENTSCHEIDUNG_1);
    let doc = noteUtils.createDocument();
    for (const a of plan.actions) doc = noteReducer(doc, a);

    expect(doc.operations.global.filter((o) => o.error)).toEqual([]);
    const s = doc.state.global;
    expect(s.noteType).toBe("DECISION");
    expect(s.status).toBe("IN_REVIEW");
    expect(s.title).toBe(
      "Vollständigkeitsprüfung BA-2026-04777 freigegeben: Bauvorlagen vollständig, Lageplan und Bauzeichnungen liegen vor.",
    );
    expect(s.provenance).toMatchObject({
      author: AUTOR,
      sourceOrigin: "IMPORT",
      sessionId: "akte:akte-1#ent-2251799813685805",
      createdAt: ENTSCHEIDUNG_1.entschiedenAm,
    });
    expect(plan.beziehung("notiz-1")).toMatchObject({
      type: "ADD_RELATIONSHIP",
      scope: "document",
      input: {
        sourceId: "notiz-1",
        targetId: "quelle-1",
        relationshipType: "DERIVED_FROM",
        metadata: { confidence: "grounded" },
      },
    });
    expect(plan.beziehung("notiz-1").input.metadata.reason).toContain(
      ENTSCHEIDUNG_1.hash.slice(0, 12),
    );
    expect(s.topics.map((t) => t.name)).toEqual([
      "§ 63 BauO Bln",
      "Gebäudeklasse 3",
      "Vollständigkeitsprüfung",
      "Entscheidung: freigeben",
    ]);
    expect(s.decisionStatus).toBe("accepted");
    expect(s.scope).toBe("BA-2026-04777");
    expect(s.description).toBe(
      "Vollständigkeitsprüfung im Verfahren BA-2026-04777 (Neubau Kindertagesstätte mit 4 Gruppen): freigegeben von sabine.kuehn (sachbearbeitung), § 63 BauO Bln.",
    );
    expect(s.content).toContain(`Siegel: ${ENTSCHEIDUNG_1.hash}`);
    expect(s.content).toContain("Getroffene Regel: regel_gk_1_3");
    expect(s.content).toContain("Vier-Augen-Prinzip: erfüllt");
    expect(plan.schluessel).toBe(s.provenance?.sessionId);
  });

  it("is deterministic: same Akte, same actions", () => {
    const a = notizAnlegen("akte-1", "q", akte(), ENTSCHEIDUNG_1);
    const b = notizAnlegen("akte-1", "q", akte(), ENTSCHEIDUNG_1);
    expect(a.actions.map((x) => x.input)).toEqual(b.actions.map((x) => x.input));
  });

  it("copes with a rejection without reason, rule or prior state", () => {
    const e = { ...ENTSCHEIDUNG_2, vorherigerZustand: "kein json" };
    const s = akte({ aktenzeichen: null, vorhaben: null });
    const plan = notizAnlegen("akte-1", "q", s, e);
    expect(notizTitel(s, e)).toBe(
      "Bauordnungsrechtliche Prüfung ohne Aktenzeichen abgelehnt",
    );
    let doc = noteUtils.createDocument();
    for (const a of plan.actions) doc = noteReducer(doc, a);
    expect(doc.operations.global.filter((o) => o.error)).toEqual([]);
    expect(doc.state.global.content).toContain("Vier-Augen-Prinzip: NICHT erfüllt");
    expect(doc.state.global.content).not.toContain("Regelauswertung");
    expect(doc.state.global.topics.map((t) => t.name)).toEqual([
      "Bauordnungsrechtliche Prüfung",
      "Entscheidung: ablehnen",
    ]);
  });

  it("keeps unknown decisions verbatim and long names short", () => {
    const e = { ...ENTSCHEIDUNG_1, entscheidung: "zurückstellen", begruendung: "x".repeat(200) };
    const plan = notizAnlegen("a", "q", akte(), e);
    expect(plan.name).toHaveLength(118);
    expect(plan.name.endsWith("…")).toBe(true);
    expect(notizTitel(akte(), e)).toContain("zurückstellen");
    expect(decisionStatus(e.entscheidung)).toBe("proposed");
    expect(decisionStatus("ablehnen")).toBe("rejected");
  });

  it("lists only the decisions that have no note yet", () => {
    const s = akte({ entscheidungen: [ENTSCHEIDUNG_1, ENTSCHEIDUNG_2] });
    const done = new Set([notizSchluessel("a", ENTSCHEIDUNG_1.id)]);
    expect(offeneEntscheidungen("a", s, done)).toEqual([ENTSCHEIDUNG_2]);
  });
});

describe("Verfahrensakte → Quelle", () => {
  it("is accepted by the source reducer and points at the Akte", () => {
    let doc = sourceUtils.createDocument();
    doc = sourceReducer(doc, quelleAnlegen("akte-1", akte()));
    expect(doc.operations.global.filter((o) => o.error)).toEqual([]);
    const s = doc.state.global;
    expect(s.title).toBe(
      "Verfahrensakte BA-2026-04777 – Neubau Kindertagesstätte mit 4 Gruppen",
    );
    expect(s.sourceType).toBe("DOCUMENTATION");
    expect(s.provenance?.url).toBe("akte:akte-1");
    expect(s.createdAt).toBe("2026-11-05T11:19:22.870Z");
    expect(s.content).toContain("akte-1");
  });

  it("falls back to the instance key and the epoch when the Akte is sparse", () => {
    const s = akte({ aktenzeichen: null, vorhaben: null, eroeffnetAm: null });
    expect(quelleTitel(s)).toBe("Verfahrensakte 2251799813685788");
    expect(quelleAnlegen("a", s).input.createdAt).toBe(new Date(0).toISOString());
    expect(quelleTitel(akte({ aktenzeichen: null, engine: null }))).toBe(
      "Verfahrensakte  – Neubau Kindertagesstätte mit 4 Gruppen",
    );
  });

  it("is EXTRACTING while the case runs and EXTRACTED once it is closed", () => {
    expect(quellenStatusSoll(akte())).toBe("EXTRACTING");
    for (const status of ["ABGESCHLOSSEN", "ABGELEHNT", "ABGEBROCHEN"] as const)
      expect(quellenStatusSoll(akte({ status }))).toBe("EXTRACTED");
  });

  it("walks only allowed status transitions", () => {
    const st = (xs: ReturnType<typeof quellenStatus>) =>
      xs.map((x) => x.input.status);
    expect(st(quellenStatus(null, "EXTRACTING"))).toEqual(["EXTRACTING"]);
    expect(st(quellenStatus("INBOX", "EXTRACTED"))).toEqual([
      "EXTRACTING",
      "EXTRACTED",
    ]);
    expect(st(quellenStatus("EXTRACTING", "EXTRACTED"))).toEqual(["EXTRACTED"]);
    expect(st(quellenStatus("EXTRACTED", "EXTRACTED"))).toEqual([]);
    expect(st(quellenStatus("EXTRACTED", "EXTRACTING"))).toEqual([]);

    let doc = sourceUtils.createDocument();
    doc = sourceReducer(doc, quelleAnlegen("a", akte()));
    for (const a of quellenStatus("INBOX", "EXTRACTED")) doc = sourceReducer(doc, a);
    expect(doc.operations.global.filter((o) => o.error)).toEqual([]);
    expect(doc.state.global.status).toBe("EXTRACTED");
  });
});

describe("Hash-Kette → BUILDS_ON", () => {
  it("finds the predecessor by its seal and links to its note", async () => {
    const { vorgaenger, vorgaengerBeziehung } = await import("./notiz.js");
    const s = akte({ entscheidungen: [ENTSCHEIDUNG_1, ENTSCHEIDUNG_2] });
    expect(vorgaenger(s, ENTSCHEIDUNG_2)).toBe(ENTSCHEIDUNG_1);
    expect(vorgaenger(s, ENTSCHEIDUNG_1)).toBeUndefined();
    expect(
      vorgaenger(akte(), { ...ENTSCHEIDUNG_2, vorgaengerHash: "unbekannt" }),
    ).toBeUndefined();
    const b = vorgaengerBeziehung("n2", "n1", ENTSCHEIDUNG_2);
    expect(b.input).toMatchObject({
      sourceId: "n2",
      targetId: "n1",
      relationshipType: "BUILDS_ON",
    });
    expect(b.input.metadata.reason).toContain(ENTSCHEIDUNG_1.hash.slice(0, 12));
    expect(
      vorgaengerBeziehung("n", "m", { ...ENTSCHEIDUNG_2, vorgaengerHash: null })
        .input.metadata.reason,
    ).toContain("Siegel …");
  });
});

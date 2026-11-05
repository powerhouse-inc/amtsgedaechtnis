import { describe, expect, it } from "vitest";
import { pruefantwort } from "./akte-view.js";
import { tx } from "./i18n.js";

describe("display translation", () => {
  it("leaves German untouched", () => {
    expect(tx("de", "Bescheidfreigabe")).toBe("Bescheidfreigabe");
  });
  it("translates the process vocabulary, keeps legal citations", () => {
    expect(
      tx(
        "en",
        "Vereinfachtes Baugenehmigungsverfahren nach § 63 BauO Bln – Planungsrecht, beantragte Abweichungen",
      ),
    ).toBe(
      "Simplified permit procedure under § 63 BauO Bln – planning law, requested deviations",
    );
    expect(tx("en", "Baugenehmigungsverfahren nach § 64 BauO Bln")).toBe(
      "Full permit procedure under § 64 BauO Bln",
    );
  });
  it("translates the exporter timeline lines", () => {
    expect(tx("en", "Aufgabe vorgelegt: Bescheidfreigabe (amtsleitung)")).toBe(
      "Task presented: Permit sign-off (amtsleitung)",
    );
    expect(tx("en", "Bescheidfreigabe zugewiesen an miriam.hoffmann")).toBe(
      "Permit sign-off assigned to miriam.hoffmann",
    );
    expect(tx("en", "miriam.hoffmann: freigeben — Bescheidfreigabe")).toBe(
      "miriam.hoffmann: approve — Permit sign-off",
    );
    expect(tx("en", "Benutzeraufgabe freigabe abgeschlossen")).toBe(
      "User task freigabe completed",
    );
    expect(
      tx(
        "en",
        "Camunda-REST/Operate: Instanz nicht mehr auffindbar (404 nach 8148 ms)",
      ),
    ).toBe(
      "Camunda REST/Operate: instance no longer found (404 after 8148 ms)",
    );
    expect(tx("en", "Regel Verfahrensart bestimmen ausgewertet → {}")).toBe(
      "Rule Determine procedure type evaluated → {}",
    );
  });
  it("keeps unknown free text as written", () => {
    expect(tx("en", "Sonderfall laut Telefonat")).toBe(
      "Sonderfall laut Telefonat",
    );
    expect(tx("en", null)).toBe("");
  });
  it("answers the audit query in English", () => {
    const lines = pruefantwort(
      {
        aktenzeichen: "BA-1",
        vorhaben: null,
        status: "ABGESCHLOSSEN",
        engine: null,
        eroeffnetAm: null,
        abgeschlossenAm: "2026-11-05T11:00:00.000Z",
        ergebnis: "Baugenehmigung erteilt",
        variablen: [],
        regelauswertungen: [],
        aufgaben: [],
        ereignisse: [],
        engineLoeschung: null,
        entscheidungen: [
          {
            id: "d",
            schritt: 1,
            userTaskKey: "1",
            elementId: "freigabe",
            aufgabe: "Bescheidfreigabe",
            akteur: "miriam.hoffmann",
            rolle: "amtsleitung",
            entscheidung: "freigeben",
            begruendung: null,
            regel: null,
            regelauswertungId: null,
            vorherigerZustand: "{}",
            vierAugenErfuellt: true,
            entschiedenAm: "2026-11-05T11:00:00.000Z",
            logPosition: "1",
            vorgaengerHash: null,
            hash: "h",
          },
        ],
      },
      "en",
    );
    expect(lines[0]).toBe(
      "Permit sign-off: approved by Miriam Hoffmann (Head of office) on 05/11/2026, 12:00:00, rule: —.",
    );
    expect(lines[1]).toBe(
      "Outcome: Building permit granted, 05/11/2026, 12:00:00.",
    );
  });
});

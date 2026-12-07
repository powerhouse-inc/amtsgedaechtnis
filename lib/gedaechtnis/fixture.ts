/** Test fixture: Akte BA-2026-04777 as recorded from a demo run (two of three decisions). */
import type {
  Entscheidung,
  VerfahrensakteState,
} from "document-models/verfahrensakte/v1";

const antrag = {
  sonderbau: false,
  aktenzeichen: "BA-2026-04777",
  gebaeudeklasse: 3,
  vorhaben: "Neubau Kindertagesstätte mit 4 Gruppen",
  verfahrensart: {
    verfahren: "Vereinfachtes Baugenehmigungsverfahren",
    rechtsgrundlage: "§ 63 BauO Bln",
    pruefumfang: "Planungsrecht, beantragte Abweichungen",
  },
};

export const ENTSCHEIDUNG_1: Entscheidung = {
  id: "ent-2251799813685805",
  schritt: 1,
  userTaskKey: "2251799813685805",
  elementId: "vollstaendigkeit",
  aufgabe: "Vollständigkeitsprüfung",
  akteur: "sabine.kuehn",
  rolle: "sachbearbeitung",
  entscheidung: "freigeben",
  begruendung: "Bauvorlagen vollständig, Lageplan und Bauzeichnungen liegen vor.",
  regel: "Vollständigkeit der Bauvorlagen nach BauVorlV Bln",
  regelauswertungId: "dmn-2251799813685800",
  vorherigerZustand: JSON.stringify(antrag),
  vierAugenErfuellt: true,
  entschiedenAm: "2026-11-05T11:19:27.978Z",
  logPosition: "1505",
  vorgaengerHash: null,
  hash: "9c2a85db9288a054320189aa9844df335598a015ef4e49c05c27c4bff2bbea31",
};

export const ENTSCHEIDUNG_2: Entscheidung = {
  ...ENTSCHEIDUNG_1,
  id: "ent-2251799813685815",
  schritt: 2,
  userTaskKey: "2251799813685815",
  elementId: "pruefung",
  aufgabe: "Bauordnungsrechtliche Prüfung",
  akteur: "tarek.okafor",
  rolle: "bauaufsicht",
  entscheidung: "ablehnen",
  begruendung: null,
  regel: null,
  regelauswertungId: null,
  vierAugenErfuellt: false,
  entschiedenAm: "2026-11-05T11:19:31.123Z",
  logPosition: "1534",
  vorgaengerHash: ENTSCHEIDUNG_1.hash,
  hash: "0342d87f31b1230035251472d976a14e354b7dba7664bf07fcbeb0806df96aed",
};

export function akte(
  overrides: Partial<VerfahrensakteState> = {},
): VerfahrensakteState {
  return {
    aktenzeichen: "BA-2026-04777",
    vorhaben: "Neubau Kindertagesstätte mit 4 Gruppen",
    status: "LAUFEND",
    engine: {
      processInstanceKey: "2251799813685788",
      processDefinitionKey: null,
      bpmnProcessId: "baugenehmigung",
      version: 1,
      partitionId: 1,
      tenantId: null,
    },
    eroeffnetAm: "2026-11-05T11:19:22.870Z",
    abgeschlossenAm: null,
    ergebnis: null,
    variablen: [],
    regelauswertungen: [
      {
        id: "dmn-2251799813685800",
        decisionId: "verfahrensart",
        decisionName: "Verfahrensart bestimmen",
        decisionVersion: 1,
        ergebnis: JSON.stringify(antrag.verfahrensart),
        treffer: [{ regelId: "regel_gk_1_3", regelIndex: 2 }],
        eingaben: [
          { name: "Sonderbau", wert: "false" },
          { name: "Gebäudeklasse", wert: "3" },
        ],
        ausgewertetAm: "2026-11-05T11:19:22.880Z",
        logPosition: "1483",
      },
    ],
    aufgaben: [],
    entscheidungen: [ENTSCHEIDUNG_1],
    ereignisse: [],
    engineLoeschung: null,
    ...overrides,
  };
}

/**
 * German / English for the Akte view and the Bühne.
 *
 * The record itself stays as it was written (German, as a German authority's
 * file would be). In English, its fixed process vocabulary — task names,
 * rules, outcomes, the exporter's timeline lines — is translated for display
 * only, by the glossary below. Free text it does not know stays German.
 */
export type Lang = "de" | "en";

export const isLang = (v: unknown): v is Lang => v === "de" || v === "en";

/** Whole phrases first (longest wins), then patterns. */
const PHRASES: [string, string][] = [
  // process vocabulary (BPMN names, headers, DMN outputs)
  [
    "Vollständigkeit der Bauvorlagen nach BauVorlV Bln",
    "Completeness of the submitted documents (BauVorlV Bln)",
  ],
  [
    "Vier-Augen-Prinzip: Zeichnung durch die Amtsleitung (Geschäftsverteilungsplan, DEMO)",
    "Four-eyes principle: signed by the head of office (allocation of duties, DEMO)",
  ],
  [
    "Planungsrecht, Abweichungen; bautechnische Nachweise geprüft",
    "planning law, deviations; structural proofs checked",
  ],
  [
    "Planungsrecht, beantragte Abweichungen",
    "planning law, requested deviations",
  ],
  [
    "voller Prüfumfang inkl. Bauordnungsrecht",
    "full review incl. building code",
  ],
  ["Vereinfachtes Baugenehmigungsverfahren", "Simplified permit procedure"],
  ["Baugenehmigungsverfahren (DEMO)", "Building permit procedure (DEMO)"],
  ["Baugenehmigungsverfahren", "Full permit procedure"],
  ["Bauordnungsrechtliche Prüfung", "Building-code review"],
  ["Vollständigkeitsprüfung", "Completeness check"],
  ["Bescheidfreigabe", "Permit sign-off"],
  ["Verfahrensart bestimmen", "Determine procedure type"],
  ["Bauantrag eingegangen", "Application received"],
  ["Freigegeben?", "Approved?"],
  ["Baugenehmigung erteilt", "Building permit granted"],
  ["Antrag abgelehnt", "Application rejected"],
  ["Verfahren abgeschlossen", "Procedure completed"],
  ["Instanz in der Engine abgebrochen", "Instance cancelled in the engine"],
  // demo case data
  [
    "Neubau Kindertagesstätte mit 4 Gruppen",
    "New day-care centre for 4 groups",
  ],
  ["Flur 3, Flurstück 471", "cadastral district 3, parcel 471"],
  [
    "Antragsteller A-7F3C (pseudonymisiert)",
    "Applicant A-7F3C (pseudonymised)",
  ],
  [
    "Bauvorlagen vollständig, Lageplan und Bauzeichnungen liegen vor.",
    "Documents complete; site plan and drawings submitted.",
  ],
  [
    "Vorhaben planungsrechtlich zulässig (§ 34 BauGB), keine Abweichungen erforderlich.",
    "Permissible under planning law (§ 34 BauGB); no deviations required.",
  ],
  ["Bescheid geprüft und gezeichnet.", "Permit notice reviewed and signed."],
  // engine deletion note
  [
    "Camunda hat die Instanz unwiderruflich gelöscht. Diese Akte bleibt bestehen.",
    "Camunda irreversibly deleted the instance. This record remains.",
  ],
  [
    "Die Engine hat die Instanz und ihre Historie gelöscht.",
    "The engine deleted the instance and its history.",
  ],
  ["Löschung beauftragt; nach", "Deletion requested; after"],
  ["noch sichtbar", "still visible"],
  // exporter timeline
  [
    "Engine: Instanz und Historie gelöscht",
    "Engine: instance and history deleted",
  ],
  [
    "Camunda-REST/Operate: Instanz nicht mehr auffindbar",
    "Camunda REST/Operate: instance no longer found",
  ],
  [
    "Camunda-REST/Operate: Instanz nach",
    "Camunda REST/Operate: instance after",
  ],
  ["Verfahren eröffnet", "Case opened"],
  ["Verfahren beendet:", "Case closed:"],
  ["Verfahren abgebrochen", "Case cancelled"],
  ["Aufgabe vorgelegt:", "Task presented:"],
  ["Startereignis", "Start event"],
  ["Endereignis", "End event"],
  ["Benutzeraufgabe", "User task"],
  ["Regelaufgabe", "Rule task"],
  ["Serviceaufgabe", "Service task"],
  ["Störung:", "Incident:"],
  ["Zeebe-Record", "Zeebe record"],
  [" an Position ", " at position "],
  ["Sonderbau", "Special building"],
  ["Gebäudeklasse", "Building class"],
];

const PATTERNS: [RegExp, string][] = [
  [/^Regel (.+) ausgewertet → /, "Rule $1 evaluated → "],
  [/ zugewiesen an /, " assigned to "],
  [/: freigeben — /, ": approve — "],
  [/: ablehnen — /, ": reject — "],
  [/ aktiviert$/, " activated"],
  [/ abgeschlossen$/, " completed"],
  [/ abgebrochen$/, " terminated"],
  [/ nach (\d+) ms/g, " after $1 ms"],
  [/ nach (§)/g, " under $1"],
];

const SORTED = [...PHRASES].sort((a, b) => b[0].length - a[0].length);

/** Display translation of record contents; German passes through. */
export function tx(lang: Lang, text: string | null | undefined): string {
  if (text == null) return "";
  if (lang === "de") return text;
  let out = text;
  for (const [de, en] of SORTED)
    if (out.includes(de)) out = out.split(de).join(en);
  for (const [re, en] of PATTERNS) out = out.replace(re, en);
  return out;
}

const UI = {
  de: {
    kettePruefen: "Kette wird geprüft",
    ketteTitel: "SHA-256 im Browser nachgerechnet",
    ketteOk: (n: number) => `✓ Hash-Kette intakt · ${n} Siegel`,
    ketteBruch: (s: number, hash: boolean) =>
      `✗ Kette gebrochen bei Schritt ${s} (${hash ? "Inhalt verändert" : "Glied fehlt"})`,
    gez: "gez.",
    von: "von",
    aktenzeichenFolgt: "Aktenzeichen folgt",
    vorhabenFolgt: "Vorhaben folgt",
    verfahrensakte: "Verfahrensakte",
    leer: "Noch kein Eintrag. Die Akte füllt sich, sobald die Engine den ersten Schritt meldet.",
    eingang: "Eingang des Antrags",
    eroeffnet: "eröffnet",
    instanz: "Camunda-Instanz",
    prozess: "Prozess",
    regelauswertung: "Regelauswertung",
    ausgewertet: "ausgewertet",
    treffer: "Treffer",
    zeile: "Zeile",
    keiner: "keiner",
    eingabe: "Eingabe",
    entscheidung: "Entscheidung",
    schritt: "Schritt",
    vierAugenOk: "Vier-Augen-Prinzip gewahrt",
    vierAugenNein: "Vier-Augen-Prinzip verletzt",
    regel: "Regel",
    standVorher: "Stand vor der Entscheidung",
    siegel: "Siegel",
    vorgaenger: "Vorgänger",
    logPosition: "Engine-Log Position",
    ketteAnfang: "Anfang der Kette",
    abschluss: "Abschluss",
    vermerk: "Vermerk: Die Engine hat diesen Vorgang gelöscht",
    festgestellt: "festgestellt",
    quelle: "Quelle",
    protokoll: (n: number) => `Engine-Protokoll: ${n} exportierte Records`,
    ja: "ja",
    nein: "nein",
  },
  en: {
    kettePruefen: "Checking chain",
    ketteTitel: "SHA-256 recomputed in the browser",
    ketteOk: (n: number) =>
      `✓ Hash chain intact · ${n} ${n === 1 ? "seal" : "seals"}`,
    ketteBruch: (s: number, hash: boolean) =>
      `✗ Chain broken at step ${s} (${hash ? "content changed" : "link missing"})`,
    gez: "signed",
    von: "by",
    aktenzeichenFolgt: "File number pending",
    vorhabenFolgt: "Project pending",
    verfahrensakte: "Case file",
    leer: "No entry yet. The file fills up as soon as the engine reports its first step.",
    eingang: "Application received",
    eroeffnet: "opened",
    instanz: "Camunda instance",
    prozess: "process",
    regelauswertung: "Rule evaluation",
    ausgewertet: "evaluated",
    treffer: "hit",
    zeile: "row",
    keiner: "none",
    eingabe: "Input",
    entscheidung: "Decision",
    schritt: "Step",
    vierAugenOk: "Four-eyes principle kept",
    vierAugenNein: "Four-eyes principle violated",
    regel: "Rule",
    standVorher: "State before the decision",
    siegel: "Seal",
    vorgaenger: "previous",
    logPosition: "engine log position",
    ketteAnfang: "start of chain",
    abschluss: "Closed",
    vermerk: "Note to file: the engine deleted this case",
    festgestellt: "recorded",
    quelle: "Source",
    protokoll: (n: number) => `Engine log: ${n} exported records`,
    ja: "yes",
    nein: "no",
  },
};

export type UiText = (typeof UI)["de"];
export const ui = (lang: Lang): UiText => UI[lang];

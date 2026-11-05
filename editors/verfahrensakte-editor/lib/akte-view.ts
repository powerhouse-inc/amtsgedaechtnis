/**
 * Plain helpers to read a Verfahrensakte for display: names, dates, the
 * prior-state diff and the auditor's answer. No React here.
 */
import type {
  Entscheidung,
  VerfahrensakteState,
} from "document-models/verfahrensakte";

/** Invented demo officials; unknown accounts show as they are. */
const PERSONEN: Record<string, string> = {
  "sabine.kuehn": "Sabine Kühn",
  "tarek.okafor": "Dr. Tarek Okafor",
  "miriam.hoffmann": "Miriam Hoffmann",
};

const ROLLEN: Record<string, string> = {
  sachbearbeitung: "Sachbearbeitung",
  bauaufsicht: "Bauaufsicht",
  amtsleitung: "Amtsleitung",
};

export const personName = (akteur: string) => PERSONEN[akteur] ?? akteur;
export const rollenName = (rolle: string | null | undefined) =>
  rolle ? (ROLLEN[rolle] ?? rolle) : "—";

const DATE = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Europe/Berlin",
});

export const datum = (iso: string | null | undefined) =>
  iso ? `${DATE.format(new Date(iso))} Uhr` : "—";

export const ENTSCHEIDUNG_LABEL: Record<string, string> = {
  freigeben: "freigegeben",
  ablehnen: "abgelehnt",
  approve: "freigegeben",
};
export const entscheidungLabel = (e: string) => ENTSCHEIDUNG_LABEL[e] ?? e;

export const STATUS_LABEL: Record<string, string> = {
  ANGELEGT: "angelegt",
  LAUFEND: "in Bearbeitung",
  ABGESCHLOSSEN: "abgeschlossen",
  ABGELEHNT: "abgelehnt",
  ABGEBROCHEN: "abgebrochen",
};

/** Field labels for the variables a Bauantrag carries. */
const FELD: Record<string, string> = {
  aktenzeichen: "Aktenzeichen",
  vorhaben: "Vorhaben",
  grundstueck: "Grundstück",
  antragsteller: "Antragsteller",
  gebaeudeklasse: "Gebäudeklasse",
  sonderbau: "Sonderbau",
  eingangAm: "Eingang",
  verfahrensart: "Verfahrensart",
  entscheidung: "letzte Entscheidung",
  begruendung: "letzte Begründung",
  ergebnis: "Ergebnis",
  verfahren: "Verfahren",
  rechtsgrundlage: "Rechtsgrundlage",
  pruefumfang: "Prüfumfang",
};
export const feldName = (k: string) => FELD[k] ?? k;

export function zeigeWert(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "ja" : "nein";
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (
      typeof o.verfahren === "string" &&
      typeof o.rechtsgrundlage === "string"
    )
      return `${o.verfahren} (${o.rechtsgrundlage})`;
    return JSON.stringify(v);
  }
  return JSON.stringify(v) ?? "—";
}

export function parseZustand(json: string): Record<string, unknown> {
  try {
    const v = JSON.parse(json) as unknown;
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export type ZustandZeile = {
  feld: string;
  wert: string;
  neu: boolean;
};

/** The prior state as rows; rows that changed since the previous step are marked. */
export function zustandZeilen(
  e: Entscheidung,
  vorher: Entscheidung | undefined,
): ZustandZeile[] {
  const jetzt = parseZustand(e.vorherigerZustand);
  const davor = vorher ? parseZustand(vorher.vorherigerZustand) : {};
  return Object.entries(jetzt)
    .filter(([k]) => k !== "eingangAm")
    .map(([k, v]) => ({
      feld: feldName(k),
      wert: zeigeWert(v),
      neu:
        vorher !== undefined && JSON.stringify(davor[k]) !== JSON.stringify(v),
    }));
}

export const kurzHash = (h: string | null | undefined) =>
  h ? `${h.slice(0, 8)}…${h.slice(-4)}` : "Anfang der Kette";

/** The auditor's question, answered from the Akte alone. */
export function pruefantwort(s: VerfahrensakteState): string[] {
  const az = s.aktenzeichen ?? "ohne Aktenzeichen";
  const lines: string[] = [];
  if (s.entscheidungen.length === 0) {
    lines.push(`Zu ${az} ist noch keine Entscheidung verzeichnet.`);
    return lines;
  }
  for (const e of s.entscheidungen) {
    lines.push(
      `${e.aufgabe}: ${entscheidungLabel(e.entscheidung)} von ${personName(e.akteur)} (${rollenName(e.rolle)}) am ${datum(e.entschiedenAm)}, Regel: ${e.regel ?? "—"}.`,
    );
  }
  if (s.ergebnis)
    lines.push(`Ergebnis: ${s.ergebnis}, ${datum(s.abgeschlossenAm)}.`);
  if (s.engineLoeschung)
    lines.push(
      `Die Prozess-Engine hat die Instanz am ${datum(s.engineLoeschung.festgestelltAm)} gelöscht; diese Akte ist davon unberührt.`,
    );
  return lines;
}

/**
 * Plain helpers to read a Verfahrensakte for display: names, dates, the
 * prior-state diff and the auditor's answer. No React here. Every helper
 * takes the display language (default German); see ./i18n.ts.
 */
import type {
  Entscheidung,
  VerfahrensakteState,
} from "document-models/verfahrensakte";
import { tx, ui, type Lang } from "./i18n.js";

/** Invented demo officials; unknown accounts show as they are. */
const PERSONEN: Record<string, string> = {
  "sabine.kuehn": "Sabine Kühn",
  "tarek.okafor": "Dr. Tarek Okafor",
  "miriam.hoffmann": "Miriam Hoffmann",
};

const ROLLEN: Record<Lang, Record<string, string>> = {
  de: {
    sachbearbeitung: "Sachbearbeitung",
    bauaufsicht: "Bauaufsicht",
    amtsleitung: "Amtsleitung",
  },
  en: {
    sachbearbeitung: "Case officer",
    bauaufsicht: "Building control",
    amtsleitung: "Head of office",
  },
};

export const personName = (akteur: string) => PERSONEN[akteur] ?? akteur;
export const rollenName = (
  rolle: string | null | undefined,
  lang: Lang = "de",
) => (rolle ? (ROLLEN[lang][rolle] ?? rolle) : "—");

const DATE_OPTS: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Europe/Berlin",
};
const DATE = {
  de: new Intl.DateTimeFormat("de-DE", DATE_OPTS),
  en: new Intl.DateTimeFormat("en-GB", DATE_OPTS),
};

export const datum = (iso: string | null | undefined, lang: Lang = "de") =>
  iso
    ? lang === "de"
      ? `${DATE.de.format(new Date(iso))} Uhr`
      : DATE.en.format(new Date(iso))
    : "—";

const ENTSCHEIDUNG_LABEL: Record<Lang, Record<string, string>> = {
  de: {
    freigeben: "freigegeben",
    ablehnen: "abgelehnt",
    approve: "freigegeben",
  },
  en: { freigeben: "approved", ablehnen: "rejected", approve: "approved" },
};
export const entscheidungLabel = (e: string, lang: Lang = "de") =>
  ENTSCHEIDUNG_LABEL[lang][e] ?? e;

const STATUS_LABEL: Record<Lang, Record<string, string>> = {
  de: {
    ANGELEGT: "angelegt",
    LAUFEND: "in Bearbeitung",
    ABGESCHLOSSEN: "abgeschlossen",
    ABGELEHNT: "abgelehnt",
    ABGEBROCHEN: "abgebrochen",
  },
  en: {
    ANGELEGT: "created",
    LAUFEND: "in progress",
    ABGESCHLOSSEN: "completed",
    ABGELEHNT: "rejected",
    ABGEBROCHEN: "cancelled",
  },
};
export const statusLabel = (status: string, lang: Lang = "de") =>
  STATUS_LABEL[lang][status] ?? status;

/** Field labels for the variables a Bauantrag carries. */
const FELD: Record<Lang, Record<string, string>> = {
  de: {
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
  },
  en: {
    aktenzeichen: "File number",
    vorhaben: "Project",
    grundstueck: "Plot",
    antragsteller: "Applicant",
    gebaeudeklasse: "Building class",
    sonderbau: "Special building",
    eingangAm: "Received",
    verfahrensart: "Procedure type",
    entscheidung: "last decision",
    begruendung: "last justification",
    ergebnis: "Outcome",
    verfahren: "Procedure",
    rechtsgrundlage: "Legal basis",
    pruefumfang: "Scope of review",
  },
};
export const feldName = (k: string, lang: Lang = "de") => FELD[lang][k] ?? k;

export function zeigeWert(v: unknown, lang: Lang = "de"): string {
  const t = ui(lang);
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? t.ja : t.nein;
  if (typeof v === "string") return tx(lang, v);
  if (typeof v === "number") return String(v);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (
      typeof o.verfahren === "string" &&
      typeof o.rechtsgrundlage === "string"
    )
      return `${tx(lang, o.verfahren)} (${o.rechtsgrundlage})`;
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
  lang: Lang = "de",
): ZustandZeile[] {
  const jetzt = parseZustand(e.vorherigerZustand);
  const davor = vorher ? parseZustand(vorher.vorherigerZustand) : {};
  return Object.entries(jetzt)
    .filter(([k]) => k !== "eingangAm")
    .map(([k, v]) => ({
      feld: feldName(k, lang),
      wert: zeigeWert(v, lang),
      neu:
        vorher !== undefined && JSON.stringify(davor[k]) !== JSON.stringify(v),
    }));
}

export const kurzHash = (h: string | null | undefined, lang: Lang = "de") =>
  h ? `${h.slice(0, 8)}…${h.slice(-4)}` : ui(lang).ketteAnfang;

/** The auditor's question, answered from the Akte alone. */
export function pruefantwort(
  s: VerfahrensakteState,
  lang: Lang = "de",
): string[] {
  const de = lang === "de";
  const az =
    s.aktenzeichen ?? (de ? "ohne Aktenzeichen" : "without file number");
  const lines: string[] = [];
  if (s.entscheidungen.length === 0) {
    lines.push(
      de
        ? `Zu ${az} ist noch keine Entscheidung verzeichnet.`
        : `No decision has been recorded for ${az} yet.`,
    );
    return lines;
  }
  for (const e of s.entscheidungen) {
    const who = `${personName(e.akteur)} (${rollenName(e.rolle, lang)})`;
    const when = datum(e.entschiedenAm, lang);
    const rule = tx(lang, e.regel) || "—";
    lines.push(
      de
        ? `${e.aufgabe}: ${entscheidungLabel(e.entscheidung, lang)} von ${who} am ${when}, Regel: ${rule}.`
        : `${tx(lang, e.aufgabe)}: ${entscheidungLabel(e.entscheidung, lang)} by ${who} on ${when}, rule: ${rule}.`,
    );
  }
  if (s.ergebnis)
    lines.push(
      de
        ? `Ergebnis: ${s.ergebnis}, ${datum(s.abgeschlossenAm, lang)}.`
        : `Outcome: ${tx(lang, s.ergebnis)}, ${datum(s.abgeschlossenAm, lang)}.`,
    );
  if (s.engineLoeschung)
    lines.push(
      de
        ? `Die Prozess-Engine hat die Instanz am ${datum(s.engineLoeschung.festgestelltAm, lang)} gelöscht; diese Akte ist davon unberührt.`
        : `The process engine deleted the instance on ${datum(s.engineLoeschung.festgestelltAm, lang)}; this record is unaffected.`,
    );
  return lines;
}

/**
 * Das Gedächtnis: aus jeder Entscheidung einer Verfahrensakte wird eine
 * Wissensnotiz (bai/knowledge-note, Typ DECISION) im Knowledge Vault; die
 * Akte selbst wird dort eine Quelle (bai/source), von der die Notizen
 * abgeleitet sind (DERIVED_FROM + extractedClaims).
 *
 * Rein: Ids, Zeiten und Texte kommen aus der Akte. Der Schlüssel
 * `akte:<akteId>#<entscheidungId>` (provenance.sessionId der Notiz) macht das
 * Anlegen idempotent; eine Quelle trägt `akte:<akteId>` als provenance.url.
 */
import {
  addTopic,
  setContent,
  setDescription,
  setMetadataField,
  setNoteType,
  setProvenance,
  setTitle,
  submitForReview,
  type KnowledgeNoteAction,
} from "@powerhousedao/knowledge-note/document-models/knowledge-note";
import {
  addExtractedClaim,
  ingestSource,
  setSourceStatus,
  type SourceStatus,
} from "@powerhousedao/knowledge-note/document-models/source";
import type {
  Entscheidung,
  Regelauswertung,
  VerfahrensakteState,
} from "document-models/verfahrensakte/v1";

/** Wer die Notizen schreibt. Freigeben muss ein Mensch (keine Selbstfreigabe). */
export const AUTOR = "amtsgedaechtnis/zeebe-export";

export const quellenSchluessel = (akteId: string) => `akte:${akteId}`;
export const notizSchluessel = (akteId: string, entscheidungId: string) =>
  `akte:${akteId}#${entscheidungId}`;

const ABGESCHLOSSEN: VerfahrensakteState["status"][] = [
  "ABGESCHLOSSEN",
  "ABGELEHNT",
  "ABGEBROCHEN",
];

const PARTIZIP: Record<string, string> = {
  freigeben: "freigegeben",
  ablehnen: "abgelehnt",
};

const partizip = (entscheidung: string) =>
  PARTIZIP[entscheidung] ?? entscheidung;

/** decisionStatus des Vaults: proposed | accepted | rejected | superseded. */
export const decisionStatus = (entscheidung: string) =>
  entscheidung === "freigeben"
    ? "accepted"
    : entscheidung === "ablehnen"
      ? "rejected"
      : "proposed";

/** Die Fakten des Antrags, wie sie dem Amt bei der Entscheidung vorlagen. */
type Vorlage = {
  aktenzeichen?: string;
  vorhaben?: string;
  gebaeudeklasse?: number | string;
  sonderbau?: boolean;
  verfahrensart?: { verfahren?: string; rechtsgrundlage?: string };
};

function vorlage(e: Entscheidung): Vorlage {
  try {
    const v = JSON.parse(e.vorherigerZustand) as unknown;
    return v && typeof v === "object" ? (v) : {};
  } catch {
    return {};
  }
}

const az = (s: VerfahrensakteState, v: Vorlage) =>
  s.aktenzeichen ?? v.aktenzeichen ?? "ohne Aktenzeichen";

export function quelleTitel(s: VerfahrensakteState) {
  const vorhaben = s.vorhaben ? ` – ${s.vorhaben}` : "";
  return `Verfahrensakte ${s.aktenzeichen ?? s.engine?.processInstanceKey ?? ""}${vorhaben}`;
}

/** Die Akte als Quelle: Stammdaten und Verweis, nicht der Verlauf (der bleibt in der Akte). */
export function quelleAnlegen(akteId: string, s: VerfahrensakteState) {
  const zeilen = [
    `# ${quelleTitel(s)}`,
    "",
    `- Aktenzeichen: ${s.aktenzeichen ?? "–"}`,
    `- Vorhaben: ${s.vorhaben ?? "–"}`,
    `- Prozess: ${s.engine?.bpmnProcessId ?? "–"} (Instanz ${s.engine?.processInstanceKey ?? "–"})`,
    `- Eröffnet: ${s.eroeffnetAm ?? "–"}`,
    `- Verfahrensakte (Powerhouse-Dokument): ${akteId}`,
    "",
    "Die Verfahrensakte ist die versiegelte, hash-verkettete Aufzeichnung dieses Verfahrens.",
    "Jede Entscheidung darin ist hier als eigene Wissensnotiz abgelegt.",
  ];
  return ingestSource({
    title: quelleTitel(s),
    content: zeilen.join("\n"),
    sourceType: "DOCUMENTATION",
    description: `Verfahrensakte ${s.aktenzeichen ?? ""} (DEMO), Quelle der Entscheidungsnotizen`,
    url: quellenSchluessel(akteId),
    author: AUTOR,
    method: "zeebe-export",
    tool: "amtsgedaechtnis",
    createdAt: s.eroeffnetAm ?? new Date(0).toISOString(),
    createdBy: AUTOR,
  });
}

/** Der Status, den die Quelle haben soll: in Arbeit, solange das Verfahren läuft. */
export function quellenStatusSoll(s: VerfahrensakteState): SourceStatus {
  return ABGESCHLOSSEN.includes(s.status) ? "EXTRACTED" : "EXTRACTING";
}

/** Aktionen, die eine Quelle vom Ist- in den Soll-Status bringen. */
export function quellenStatus(
  ist: SourceStatus | null | undefined,
  soll: SourceStatus,
): ReturnType<typeof setSourceStatus>[] {
  const von = ist ?? "INBOX";
  if (von === soll) return [];
  if (von === "INBOX" && soll === "EXTRACTED")
    return [
      setSourceStatus({ status: "EXTRACTING" }),
      setSourceStatus({ status: "EXTRACTED" }),
    ];
  if (von === "EXTRACTED" && soll === "EXTRACTING") return [];
  return [setSourceStatus({ status: soll })];
}

export const quelleVerweis = (notizId: string) =>
  addExtractedClaim({ claimRef: notizId });

export function notizTitel(s: VerfahrensakteState, e: Entscheidung) {
  const v = vorlage(e);
  const grund = e.begruendung ? `: ${e.begruendung}` : "";
  return `${e.aufgabe} ${az(s, v)} ${partizip(e.entscheidung)}${grund}`;
}

function regelZeilen(r: Regelauswertung | undefined) {
  if (!r) return [];
  const eingaben = r.eingaben.map((i) => `${i.name} = ${i.wert}`).join(", ");
  const treffer = r.treffer.map((t) => t.regelId).join(", ");
  return [
    "",
    "## Regelauswertung (DMN)",
    "",
    `- Entscheidungstabelle: ${r.decisionName ?? r.decisionId} (v${r.decisionVersion ?? "?"})`,
    `- Eingaben: ${eingaben || "–"}`,
    `- Getroffene Regel: ${treffer || "keine"}`,
    `- Ergebnis: ${r.ergebnis}`,
  ];
}

export type NotizPlan = {
  schluessel: string;
  name: string;
  actions: KnowledgeNoteAction[];
  /** Die Kante Notiz → Quelle; braucht die Id der angelegten Notiz. */
  beziehung: (notizId: string) => BeziehungAction;
};

/**
 * Eine Verknüpfung im Vault ist eine Reactor-Beziehung (ADD_RELATIONSHIP, wie
 * der Notiz-Editor der App sie schreibt), mit Grund und Konfidenz; daraus baut
 * der GraphIndexer die Kanten.
 */
export type BeziehungAction = {
  id: string;
  type: "ADD_RELATIONSHIP";
  scope: "document";
  timestampUtcMs: string;
  input: {
    sourceId: string;
    targetId: string;
    relationshipType: "DERIVED_FROM" | "BUILDS_ON";
    metadata: { reason: string; confidence: "grounded" };
  };
};

/**
 * Die Hash-Kette der Akte als Kante: eine Entscheidung baut auf der vorigen
 * auf (deren Siegel sie als vorgaengerHash trägt).
 */
export function vorgaengerBeziehung(
  notizId: string,
  vorgaengerNotizId: string,
  e: Entscheidung,
): BeziehungAction {
  return {
    id: `${notizId}-${e.id}-vorgaenger`,
    type: "ADD_RELATIONSHIP",
    scope: "document",
    timestampUtcMs: e.entschiedenAm,
    input: {
      sourceId: notizId,
      targetId: vorgaengerNotizId,
      relationshipType: "BUILDS_ON",
      metadata: {
        reason: `Schritt ${e.schritt} folgt auf das Siegel ${(e.vorgaengerHash ?? "").slice(0, 12)}… (Hash-Kette der Verfahrensakte)`,
        confidence: "grounded",
      },
    },
  };
}

/** Die Entscheidung, deren Siegel `e` als Vorgänger trägt. */
export function vorgaenger(
  s: VerfahrensakteState,
  e: Entscheidung,
): Entscheidung | undefined {
  return e.vorgaengerHash
    ? s.entscheidungen.find((x) => x.hash === e.vorgaengerHash)
    : undefined;
}

export function quellenBeziehung(
  notizId: string,
  quelleId: string,
  e: Entscheidung,
): BeziehungAction {
  return {
    id: `${notizId}-${e.id}-quelle`,
    type: "ADD_RELATIONSHIP",
    scope: "document",
    timestampUtcMs: e.entschiedenAm,
    input: {
      sourceId: notizId,
      targetId: quelleId,
      relationshipType: "DERIVED_FROM",
      metadata: {
        reason: `Entscheidung ${e.schritt} der Verfahrensakte, Siegel ${e.hash.slice(0, 12)}…`,
        confidence: "grounded",
      },
    },
  };
}

/**
 * Die Notiz einer Entscheidung: Titel als ein Satz, Inhalt mit Vorhaben,
 * Regel, Begründung und Siegel, Themen zum Wiederfinden ähnlicher Fälle, und
 * zur Prüfung vorgelegt. `quelleId` ist das bai/source-Dokument der Akte.
 */
export function notizAnlegen(
  akteId: string,
  quelleId: string,
  s: VerfahrensakteState,
  e: Entscheidung,
): NotizPlan {
  const v = vorlage(e);
  const r = s.regelauswertungen.find((x) => x.id === e.regelauswertungId);
  const at = e.entschiedenAm;
  const titel = notizTitel(s, e);
  const rechtsgrundlage = v.verfahrensart?.rechtsgrundlage;
  const verfahren = v.verfahrensart?.verfahren;
  const vorhaben = v.vorhaben ?? s.vorhaben;

  const inhalt = [
    `# ${titel}`,
    "",
    `- Vorhaben: ${vorhaben ?? "–"}`,
    `- Gebäudeklasse: ${v.gebaeudeklasse ?? "–"}${v.sonderbau ? " (Sonderbau)" : ""}`,
    `- Verfahren: ${verfahren ?? "–"}${rechtsgrundlage ? ` (${rechtsgrundlage})` : ""}`,
    `- Schritt ${e.schritt}: ${e.aufgabe}`,
    `- Entscheidung: **${e.entscheidung}** durch ${e.akteur}${e.rolle ? ` (${e.rolle})` : ""} am ${at}`,
    `- Begründung: ${e.begruendung ?? "–"}`,
    `- Angewandte Regel: ${e.regel ?? "–"}`,
    `- Vier-Augen-Prinzip: ${e.vierAugenErfuellt ? "erfüllt" : "NICHT erfüllt"}`,
    ...regelZeilen(r),
    "",
    "## Nachweis",
    "",
    `- Verfahrensakte: ${akteId} (Aktenzeichen ${az(s, v)})`,
    `- Siegel: ${e.hash}`,
    `- Vorgänger-Siegel: ${e.vorgaengerHash ?? "– (erste Entscheidung)"}`,
    `- Zeebe-Log-Position: ${e.logPosition}, User Task ${e.userTaskKey}`,
  ].join("\n");

  const themen = [
    rechtsgrundlage,
    v.gebaeudeklasse != null ? `Gebäudeklasse ${v.gebaeudeklasse}` : null,
    e.aufgabe,
    `Entscheidung: ${e.entscheidung}`,
  ].filter((t): t is string => !!t);

  const actions: KnowledgeNoteAction[] = [
    setProvenance({
      author: AUTOR,
      sourceOrigin: "IMPORT",
      sessionId: notizSchluessel(akteId, e.id),
      createdAt: at,
    }),
    setTitle({ title: titel, updatedAt: at }),
    setDescription({
      description: `${e.aufgabe} im Verfahren ${az(s, v)}${vorhaben ? ` (${vorhaben})` : ""}: ${partizip(e.entscheidung)} von ${e.akteur}${e.rolle ? ` (${e.rolle})` : ""}${rechtsgrundlage ? `, ${rechtsgrundlage}` : ""}.`,
      updatedAt: at,
    }),
    setNoteType({ noteType: "DECISION", updatedAt: at }),
    setContent({ content: inhalt, updatedAt: at }),
    setMetadataField({
      field: "context",
      value: [vorhaben, verfahren, e.regel].filter(Boolean).join(" · "),
      updatedAt: at,
    }),
    setMetadataField({
      field: "decisionStatus",
      value: decisionStatus(e.entscheidung),
      updatedAt: at,
    }),
    setMetadataField({ field: "scope", value: az(s, v), updatedAt: at }),
    ...themen.map((name, i) =>
      addTopic({ id: `${e.id}-thema-${i}`, name }),
    ),
    submitForReview({
      id: `${e.id}-vorlage`,
      actor: AUTOR,
      timestamp: at,
      comment: "Aus der Verfahrensakte übernommen; Freigabe durch eine Person.",
    }),
  ];

  return {
    schluessel: notizSchluessel(akteId, e.id),
    name: titel.length > 120 ? `${titel.slice(0, 117)}…` : titel,
    actions,
    beziehung: (notizId) => quellenBeziehung(notizId, quelleId, e),
  };
}

/** Die Entscheidungen einer Akte, für die es noch keine Notiz gibt. */
export function offeneEntscheidungen(
  akteId: string,
  s: VerfahrensakteState,
  vorhanden: { has(schluessel: string): boolean },
): Entscheidung[] {
  return s.entscheidungen.filter(
    (e) => !vorhanden.has(notizSchluessel(akteId, e.id)),
  );
}

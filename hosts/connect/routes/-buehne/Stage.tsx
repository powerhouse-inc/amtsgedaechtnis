import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AkteStyles } from "../../../../editors/verfahrensakte-editor/components/AkteStyles.js";
import { AkteView } from "../../../../editors/verfahrensakte-editor/components/AkteView.js";
import {
  datum,
  pruefantwort,
} from "../../../../editors/verfahrensakte-editor/lib/akte-view.js";
import {
  tx,
  type Lang,
} from "../../../../editors/verfahrensakte-editor/lib/i18n.js";
import type { StageApi } from "./api.js";
import { usePoll, type AkteSicht, type CamundaSicht } from "./api.js";
import { StageStyles } from "./StageStyles.js";

/** The invented officials, one per user task (DEMO). */
const SCHRITTE = [
  {
    elementId: "vollstaendigkeit",
    titel: "Vollständigkeitsprüfung",
    akteur: "sabine.kuehn",
    name: "Sabine Kühn",
    rolle: "Sachbearbeitung",
    rolleEn: "Case officer",
    begruendung:
      "Bauvorlagen vollständig, Lageplan und Bauzeichnungen liegen vor.",
  },
  {
    elementId: "pruefung",
    titel: "Bauordnungsrechtliche Prüfung",
    akteur: "tarek.okafor",
    name: "Dr. Tarek Okafor",
    rolle: "Bauaufsicht",
    rolleEn: "Building control",
    begruendung:
      "Vorhaben planungsrechtlich zulässig (§ 34 BauGB), keine Abweichungen erforderlich.",
  },
  {
    elementId: "freigabe",
    titel: "Bescheidfreigabe",
    akteur: "miriam.hoffmann",
    name: "Miriam Hoffmann",
    rolle: "Amtsleitung",
    rolleEn: "Head of office",
    begruendung: "Bescheid geprüft und gezeichnet.",
    ergebnis: "Baugenehmigung erteilt",
  },
] as const;

export function neuerAntrag() {
  const n = 4000 + Math.floor(Math.random() * 999);
  return {
    aktenzeichen: `BA-2026-0${n}`,
    vorhaben: "Neubau Kindertagesstätte mit 4 Gruppen",
    grundstueck: "Musterstraße 12, 12345 Berlin (Flur 3, Flurstück 471)",
    antragsteller: "Antragsteller A-7F3C (pseudonymisiert)",
    gebaeudeklasse: 3,
    sonderbau: false,
  };
}

type Beat = {
  id: string;
  label: string;
  wer?: string;
  bereit: boolean;
  erledigt: boolean;
  run: () => Promise<void>;
};

const ELEMENT_LABEL: Record<Lang, Record<string, string>> = {
  de: {
    PROCESS: "Prozess",
    START_EVENT: "Start",
    END_EVENT: "Ende",
    USER_TASK: "Benutzeraufgabe",
    BUSINESS_RULE_TASK: "Regel (DMN)",
    EXCLUSIVE_GATEWAY: "Gateway",
  },
  en: {
    PROCESS: "Process",
    START_EVENT: "Start",
    END_EVENT: "End",
    USER_TASK: "User task",
    BUSINESS_RULE_TASK: "Rule (DMN)",
    EXCLUSIVE_GATEWAY: "Gateway",
  },
};

const TEXT = {
  de: {
    vergessen: "Camunda kennt diese Instanz nicht mehr.",
    nachsehen: "In Operate nachsehen",
    oeffnen: "In Operate öffnen",
    abfrage: "Camunda wird abgefragt …",
    nichtErreichbar: "Camunda ist nicht erreichbar:",
    laeuft: "Läuft",
    angelegt: "Instanz wird angelegt …",
    tickerLeer: "wartet auf Records",
    claim: "Die Engine darf vergessen. Die Akte nicht.",
    ablauf: "Ablauf",
    antrag: "Bauantrag stellen",
    loeschen: "Instanz in Camunda löschen",
    unwiderruflich: "unwiderruflich",
    anfrage: "Prüfanfrage beantworten",
    spaeter: "zwei Jahre später",
    laeuftGerade: "läuft …",
    neu: "Neuer Vorgang",
    camundaSub: "Orchestrierung · Operate-Daten",
    akteSub: (n: number | null) =>
      `Verfahrensakte · ${n === null ? "—" : `${n} Operationen`}`,
    frage: (az: string | null) =>
      `Der Rechnungshof fragt: Wer hat ${az} freigegeben, wann, nach welcher Regel, und was war der Stand davor?`,
    beantwortet: (d: string) =>
      `Beantwortet allein aus der Akte, ${d}. Camunda wurde nicht gefragt.`,
    schliessen: "Schließen",
    akteEntsteht: "Die Akte entsteht mit dem ersten exportierten Record …",
    h1: "Wer hat den Bauantrag freigegeben?",
    intro:
      "Camunda 8 orchestriert drei Freigaben. Ein Exporter schreibt jeden Schritt als Operation in eine Verfahrensakte in Powerhouse. Dann wird die Instanz in Camunda gelöscht, wie es Aufbewahrungsfristen, DSGVO oder Aufräumjobs täglich tun. Die Frage des Prüfers bleibt beantwortbar.",
    taste: "Mit → oder Leertaste geht es zum nächsten Schritt.",
    bisher: "Bisherige Vorgänge",
    keine: "Noch keine Akten.",
    status: (st: string, weg: boolean) =>
      `${({ ABGESCHLOSSEN: "abgeschlossen", LAUFEND: "laufend", ABGELEHNT: "abgelehnt", ABGEBROCHEN: "abgebrochen", ANGELEGT: "angelegt" } as Record<string, string>)[st] ?? st}${weg ? ", in Camunda gelöscht" : ""}`,
  },
  en: {
    vergessen: "Camunda no longer knows this instance.",
    nachsehen: "Check in Operate",
    oeffnen: "Open in Operate",
    abfrage: "Querying Camunda …",
    nichtErreichbar: "Camunda is not reachable:",
    laeuft: "Is",
    angelegt: "Creating instance …",
    tickerLeer: "waiting for records",
    claim: "The engine may forget. The record does not.",
    ablauf: "Sequence",
    antrag: "Submit application",
    loeschen: "Delete instance in Camunda",
    unwiderruflich: "irreversible",
    anfrage: "Answer the audit query",
    spaeter: "two years later",
    laeuftGerade: "running …",
    neu: "New case",
    camundaSub: "Orchestration · Operate data",
    akteSub: (n: number | null) =>
      `Case file · ${n === null ? "—" : `${n} operations`}`,
    frage: (az: string | null) =>
      `The court of audit asks: who approved ${az}, when, under which rule, and what was the state before?`,
    beantwortet: (d: string) =>
      `Answered from the case file alone, ${d}. Camunda was not asked.`,
    schliessen: "Close",
    akteEntsteht: "The case file starts with the first exported record …",
    h1: "Who approved the building permit?",
    intro:
      "Camunda 8 orchestrates three approvals. An exporter writes every step as an operation into a case file in Powerhouse. Then the instance is deleted in Camunda, as retention policies, GDPR requests or cleanup jobs do every day. The auditor's question can still be answered.",
    taste: "Press → or space for the next step.",
    bisher: "Previous cases",
    keine: "No case files yet.",
    status: (st: string, weg: boolean) =>
      `${({ ABGESCHLOSSEN: "completed", LAUFEND: "running", ABGELEHNT: "rejected", ABGEBROCHEN: "cancelled", ANGELEGT: "created" } as Record<string, string>)[st] ?? st}${weg ? ", deleted in Camunda" : ""}`,
  },
};

function CamundaPanel({
  sicht,
  geloescht,
  loescht,
  lang,
}: {
  sicht: CamundaSicht | null;
  geloescht: boolean;
  loescht: boolean;
  lang: Lang;
}) {
  const t = TEXT[lang];
  const leer = sicht && sicht.erreichbar && !sicht.gefunden;
  if (loescht || (leer && geloescht)) {
    return (
      <div className={`bn-void${loescht ? " bn-void-laeuft" : ""}`}>
        <div className="bn-void-code">{loescht ? "…" : "404"}</div>
        <p className="bn-void-satz">
          {loescht ? "POST /v2/process-instances/{key}/deletion" : t.vergessen}
        </p>
        <blockquote>
          {lang === "de" ? "„" : "“"}Deletion is irreversible.
          {lang === "de" ? "“" : "”"}
          <cite>Camunda Docs, Process instance deletion</cite>
        </blockquote>
        {!loescht && (
          <blockquote>
            {lang === "de" ? "„" : "“"}If no exporters are configured, Zeebe
            automatically deletes data when it&apos;s no longer needed.
            {lang === "de" ? "“" : "”"}
            <cite>Camunda Docs, Exporters</cite>
          </blockquote>
        )}
        {sicht && !loescht && (
          <a
            className="bn-operate"
            href={sicht.operateUrl}
            target="_blank"
            rel="noreferrer"
          >
            {t.nachsehen}
          </a>
        )}
      </div>
    );
  }
  if (!sicht) return <p className="bn-hinweis">{t.abfrage}</p>;
  if (!sicht.erreichbar)
    return (
      <p className="bn-hinweis bn-fehler">
        {t.nichtErreichbar} {sicht.fehler}. {t.laeuft}{" "}
        <code>services/camunda</code> {lang === "de" ? "?" : "running?"}
      </p>
    );
  if (!sicht.gefunden || !sicht.instanz)
    return <p className="bn-hinweis">{t.angelegt}</p>;
  const i = sicht.instanz;
  return (
    <div className="bn-engine">
      <div className="bn-engine-kopf">
        <span className={`bn-chip bn-chip-${i.state.toLowerCase()}`}>
          {i.state}
        </span>
        <span className="bn-key">{i.processInstanceKey}</span>
        <span>{i.processDefinitionId}</span>
      </div>
      <ol className="bn-elemente">
        {sicht.elemente
          .filter((e) => e.type !== "SEQUENCE_FLOW" && e.type !== "PROCESS")
          .map((e) => {
            const task = sicht.aufgaben.find(
              (t) => t.elementId === e.elementId,
            );
            return (
              <li
                key={`${e.elementId}-${e.state}`}
                className={`bn-el bn-el-${e.state.toLowerCase()}`}
              >
                <span className="bn-el-name">
                  {tx(lang, e.elementName ?? e.elementId)}
                </span>
                <span className="bn-el-typ">
                  {ELEMENT_LABEL[lang][e.type] ?? e.type}
                </span>
                <span className="bn-el-state">{e.state}</span>
                {task && (
                  <span className="bn-el-task">
                    {task.candidateGroups.join(", ")}
                    {task.assignee ? ` · ${task.assignee}` : ""}
                  </span>
                )}
              </li>
            );
          })}
      </ol>
      <a
        className="bn-operate"
        href={sicht.operateUrl}
        target="_blank"
        rel="noreferrer"
      >
        {t.oeffnen}
      </a>
    </div>
  );
}

function Ticker({ akte, lang }: { akte: AkteSicht | null; lang: Lang }) {
  const ev = akte?.state.ereignisse.slice(-5) ?? [];
  return (
    <div className="bn-ticker" aria-live="polite">
      <span className="bn-ticker-titel">Exporter → Powerhouse</span>
      {ev.length === 0 ? (
        <span className="bn-ticker-leer">{TEXT[lang].tickerLeer}</span>
      ) : (
        ev.map((e) => (
          <span key={e.id} className="bn-ticker-ev">
            <span className="bn-key">{e.logPosition}</span>{" "}
            {tx(lang, e.zusammenfassung)}
          </span>
        ))
      )}
    </div>
  );
}

export function Stage({
  api,
  pik,
  setPik,
  lang,
  setLang,
}: {
  api: StageApi;
  pik: string | null;
  setPik: (k: string | null) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
}) {
  const t = TEXT[lang];
  const camunda = usePoll(pik, () => api.camunda(pik!), 800);
  const akte = usePoll(pik, () => api.akte(pik!), 600);
  const [busy, setBusy] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [anfrage, setAnfrage] = useState(false);
  const [loescht, setLoescht] = useState(false);
  // beats whose action succeeded, until the polled data catches up
  const [gemacht, setGemacht] = useState<Set<string>>(new Set());

  // decisions that arrive while we watch get the stamp moment
  const gesehen = useRef<Set<string> | null>(null);
  const [frisch, setFrisch] = useState<Set<string>>(new Set());
  const ids = akte.value?.state.entscheidungen.map((e) => e.id) ?? [];
  const idKey = ids.join();
  useEffect(() => {
    if (!akte.value) return;
    if (gesehen.current === null) {
      gesehen.current = new Set(ids);
      return;
    }
    const neu = ids.filter((id) => !gesehen.current!.has(id));
    if (neu.length) {
      neu.forEach((id) => gesehen.current!.add(id));
      setFrisch(new Set(neu));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idKey, akte.value === null]);
  useEffect(() => {
    gesehen.current = null;
    setAnfrage(false);
    setGemacht(new Set());
  }, [pik]);

  const c = camunda.value;
  const a = akte.value;
  const geloescht = a?.engineGeloescht ?? false;

  const run = useCallback(async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    setFehler(null);
    try {
      await fn();
      setGemacht((g) => new Set(g).add(id));
    } catch (err) {
      setFehler(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }, []);

  const beats: Beat[] = useMemo(() => {
    const entschieden = new Set(
      a?.state.entscheidungen.map((e) => e.elementId),
    );
    const list: Beat[] = [
      {
        id: "antrag",
        label: t.antrag,
        bereit: !pik,
        erledigt: !!pik,
        run: async () => {
          const o = await api.antragStellen(neuerAntrag());
          setPik(o.processInstanceKey);
        },
      },
      ...SCHRITTE.map((s) => {
        const task = c?.aufgaben.find(
          (t) => t.elementId === s.elementId && t.state === "CREATED",
        );
        return {
          id: s.elementId,
          label: tx(lang, s.titel),
          wer: `${s.name}, ${lang === "de" ? s.rolle : s.rolleEn}`,
          bereit: !!task,
          erledigt: entschieden.has(s.elementId),
          run: async () => {
            await api.entscheiden({
              userTaskKey: task!.userTaskKey,
              akteur: s.akteur,
              entscheidung: "freigeben",
              begruendung: s.begruendung,
              ergebnis: "ergebnis" in s ? s.ergebnis : undefined,
            });
          },
        };
      }),
      {
        id: "loeschen",
        label: t.loeschen,
        wer: t.unwiderruflich,
        bereit: !!c?.gefunden && c.instanz?.state === "COMPLETED" && !geloescht,
        erledigt: geloescht && !!c && !c.gefunden,
        run: async () => {
          setLoescht(true);
          try {
            await api.loeschen(pik!);
          } finally {
            setLoescht(false);
          }
        },
      },
      {
        id: "anfrage",
        label: t.anfrage,
        wer: t.spaeter,
        bereit: geloescht && !!c && !c.gefunden && !anfrage,
        erledigt: anfrage,
        run: async () => setAnfrage(true),
      },
    ];
    return list;
  }, [a, c, pik, geloescht, anfrage, api, setPik, lang, t]);

  for (const b of beats) if (gemacht.has(b.id)) b.erledigt = true;
  const naechster = beats.find((b) => b.bereit && !b.erledigt);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (
        ev.target instanceof HTMLElement &&
        ["INPUT", "TEXTAREA"].includes(ev.target.tagName)
      )
        return;
      if ((ev.key === "ArrowRight" || ev.key === " ") && naechster && !busy) {
        ev.preventDefault();
        void run(naechster.id, naechster.run);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [naechster, busy, run]);

  return (
    <div className="bn-buehne" lang={lang}>
      <AkteStyles />
      <StageStyles />
      <header className="bn-kopf">
        <div className="bn-marke">
          <strong>Amtsgedächtnis</strong>
          <span>{t.claim}</span>
        </div>
        <nav className="bn-beats" aria-label={t.ablauf}>
          {beats.map((b, i) => (
            <button
              key={b.id}
              type="button"
              className={`bn-beat${b.erledigt ? " erledigt" : ""}${naechster?.id === b.id ? " naechster" : ""}`}
              disabled={!b.bereit || b.erledigt || !!busy}
              onClick={() => void run(b.id, b.run)}
            >
              <span className="bn-beat-nr">{i + 1}</span>
              <span className="bn-beat-text">
                {busy === b.id ? t.laeuftGerade : b.label}
                {b.wer && <small>{b.wer}</small>}
              </span>
            </button>
          ))}
        </nav>
        {pik && (
          <button type="button" className="bn-neu" onClick={() => setPik(null)}>
            {t.neu}
          </button>
        )}
        <div
          className="bn-sprache"
          role="group"
          aria-label="Sprache / Language"
        >
          {(["de", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              className={lang === l ? "aktiv" : undefined}
              onClick={() => setLang(l)}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>
      {fehler && (
        <div className="bn-fehlerband" role="alert">
          {fehler}
        </div>
      )}

      {!pik ? (
        <Start api={api} setPik={setPik} lang={lang} />
      ) : (
        <main className="bn-split">
          <section
            className={`bn-seite bn-links${geloescht && c && !c.gefunden ? " bn-vergessen" : ""}`}
          >
            <h2>
              Camunda 8 <span>{t.camundaSub}</span>
            </h2>
            <CamundaPanel
              sicht={c}
              geloescht={geloescht}
              loescht={loescht}
              lang={lang}
            />
          </section>
          <section className="bn-seite bn-rechts">
            <h2>
              Powerhouse <span>{t.akteSub(a ? a.operationen : null)}</span>
            </h2>
            {anfrage && a && (
              <div className="bn-anfrage" role="dialog" aria-label={t.anfrage}>
                <p className="bn-anfrage-frage">{t.frage(a.aktenzeichen)}</p>
                <ol>
                  {pruefantwort(a.state, lang).map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ol>
                <p className="bn-anfrage-fuss">
                  {t.beantwortet(datum(new Date().toISOString(), lang))}
                </p>
                <button type="button" onClick={() => setAnfrage(false)}>
                  {t.schliessen}
                </button>
              </div>
            )}
            {a ? (
              <div className="bn-akte-scroll">
                <AkteView
                  state={a.state}
                  frischeEntscheidungen={frisch}
                  kompakt
                  lang={lang}
                />
              </div>
            ) : (
              <p className="bn-hinweis">{t.akteEntsteht}</p>
            )}
          </section>
        </main>
      )}
      <Ticker akte={a} lang={lang} />
    </div>
  );
}

function Start({
  api,
  setPik,
  lang,
}: {
  api: StageApi;
  setPik: (k: string) => void;
  lang: Lang;
}) {
  const t = TEXT[lang];
  const list = usePoll("akten", () => api.akten(), 3000);
  return (
    <main className="bn-start">
      <div className="bn-start-text">
        <h1>{t.h1}</h1>
        <p>{t.intro}</p>
        <p className="bn-taste">{t.taste}</p>
      </div>
      <div className="bn-start-akten">
        <h2>{t.bisher}</h2>
        {list.error && <p className="bn-fehler">{list.error}</p>}
        {list.value?.length === 0 && <p>{t.keine}</p>}
        <ul>
          {list.value?.map((x) => (
            <li key={x.documentId}>
              <button
                type="button"
                onClick={() =>
                  x.processInstanceKey && setPik(x.processInstanceKey)
                }
              >
                <b>{x.aktenzeichen ?? x.processInstanceKey}</b>
                <span>{t.status(x.status, x.engineGeloescht)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

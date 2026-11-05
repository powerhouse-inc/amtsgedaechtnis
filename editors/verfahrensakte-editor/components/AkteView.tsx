import type {
  Entscheidung,
  VerfahrensakteState,
} from "document-models/verfahrensakte";
import { useEffect, useRef, useState } from "react";
import {
  verifyChain,
  webCryptoSha256,
  type ChainCheck,
} from "../../../lib/akte-hash.js";
import {
  datum,
  entscheidungLabel,
  kurzHash,
  personName,
  rollenName,
  statusLabel,
  zeigeWert,
  zustandZeilen,
  feldName,
  parseZustand,
} from "../lib/akte-view.js";
import { tx, ui, type Lang } from "../lib/i18n.js";

/** Re-verifies the hash chain in the browser (WebCrypto). */
export function useKettenpruefung(entscheidungen: Entscheidung[]) {
  const [check, setCheck] = useState<ChainCheck | null>(null);
  // every field, not just the hashes: a changed field must re-run the check
  const key = JSON.stringify(entscheidungen);
  useEffect(() => {
    let live = true;
    verifyChain(entscheidungen, webCryptoSha256)
      .then((r) => live && setCheck(r))
      .catch(() => live && setCheck(null));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return check;
}

function Kette({
  check,
  count,
  lang,
}: {
  check: ChainCheck | null;
  count: number;
  lang: Lang;
}) {
  const t = ui(lang);
  if (count === 0) return null;
  if (!check) return <span className="ag-kette">{t.kettePruefen}</span>;
  return check.ok ? (
    <span className="ag-kette ok" title={t.ketteTitel}>
      {t.ketteOk(check.count)}
    </span>
  ) : (
    <span className="ag-kette bad">
      {t.ketteBruch(check.schritt, check.reason === "hash")}
    </span>
  );
}

function Stempel({
  e,
  frisch,
  lang,
}: {
  e: Entscheidung;
  frisch: boolean;
  lang: Lang;
}) {
  const t = ui(lang);
  const ab = e.entscheidung === "ablehnen";
  return (
    <div
      className={`ag-stempel${ab ? " abgelehnt" : ""}${frisch ? " ag-frisch" : ""}`}
      aria-label={`${entscheidungLabel(e.entscheidung, lang)} ${t.von} ${personName(e.akteur)}`}
    >
      <div className="wort">{entscheidungLabel(e.entscheidung, lang)}</div>
      <div className="wer">
        {t.gez} {personName(e.akteur)}
        <br />
        {rollenName(e.rolle, lang)}
      </div>
    </div>
  );
}

export type AkteViewProps = {
  state: VerfahrensakteState;
  /** Decisions that arrived since the last render get the stamp moment. */
  frischeEntscheidungen?: Set<string>;
  /** Show the full engine protocol (all exported records). */
  protokollOffen?: boolean;
  /** Stage mode: opening sheets in one line each, newest stamp scrolled into view. */
  kompakt?: boolean;
  /** Display language; the record's contents are translated for display only. */
  lang?: Lang;
};

export function AkteView({
  state: s,
  frischeEntscheidungen,
  protokollOffen = false,
  kompakt = false,
  lang = "de",
}: AkteViewProps) {
  const t = ui(lang);
  const neueste = useRef<HTMLElement | null>(null);
  const letzte = s.entscheidungen.at(-1)?.id;
  const geloescht = !!s.engineLoeschung;
  useEffect(() => {
    if (kompakt)
      neueste.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [kompakt, letzte, geloescht]);
  const check = useKettenpruefung(s.entscheidungen);
  let blatt = 0;
  const next = () => ++blatt;
  const eroeffnung = s.variablen.length
    ? Object.fromEntries(
        s.variablen
          .filter((v) =>
            [
              "vorhaben",
              "grundstueck",
              "antragsteller",
              "gebaeudeklasse",
              "sonderbau",
            ].includes(v.name),
          )
          .map((v) => [v.name, parseZustand(`{"v":${v.wert}}`).v]),
      )
    : {};
  const regel = s.regelauswertungen.at(-1);

  return (
    <div className="ag-akte" lang={lang}>
      <div className="ag-deckel">
        <div className="ag-az">{s.aktenzeichen ?? t.aktenzeichenFolgt}</div>
        <div className="ag-status">
          {t.verfahrensakte}
          <strong>{statusLabel(s.status, lang)}</strong>
          <Kette check={check} count={s.entscheidungen.length} lang={lang} />
        </div>
        <div className="ag-vorhaben">
          {s.vorhaben ? tx(lang, s.vorhaben) : t.vorhabenFolgt}
        </div>
      </div>

      {!s.engine ? (
        <div className="ag-blatt ag-leer" data-blatt="–">
          {t.leer}
        </div>
      ) : (
        <div className="ag-blaetter">
          <section className="ag-blatt" data-blatt={next()}>
            <h3>{t.eingang}</h3>
            <div className="ag-meta">
              {t.eroeffnet} <b>{datum(s.eroeffnetAm, lang)}</b> · {t.instanz}{" "}
              <b>{s.engine.processInstanceKey}</b> · {t.prozess}{" "}
              {s.engine.bpmnProcessId} v{s.engine.version ?? "?"}
            </div>
            {!kompakt && (
              <dl className="ag-felder">
                {Object.entries(eroeffnung).map(([k, v]) => (
                  <div key={k} style={{ display: "contents" }}>
                    <dt>{feldName(k, lang)}</dt>
                    <dd>{zeigeWert(v, lang)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          {regel && (
            <section className="ag-blatt" data-blatt={next()}>
              <h3>
                {t.regelauswertung}:{" "}
                {tx(lang, regel.decisionName ?? regel.decisionId)}
              </h3>
              <div className="ag-meta">
                {t.ausgewertet} <b>{datum(regel.ausgewertetAm, lang)}</b> · DMN{" "}
                {regel.decisionId} v{regel.decisionVersion ?? "?"} · {t.treffer}{" "}
                <b>
                  {regel.treffer
                    .map((h) => `${h.regelId} (${t.zeile} ${h.regelIndex})`)
                    .join(", ") || t.keiner}
                </b>
              </div>
              {kompakt ? (
                <div className="ag-regel">
                  {zeigeWert(parseZustand(regel.ergebnis), lang)}
                </div>
              ) : (
                <dl className="ag-felder">
                  {regel.eingaben.map((i) => (
                    <div key={i.name} style={{ display: "contents" }}>
                      <dt>
                        {t.eingabe} {tx(lang, i.name)}
                      </dt>
                      <dd>{i.wert}</dd>
                    </div>
                  ))}
                  {Object.entries(parseZustand(regel.ergebnis)).map(
                    ([k, v]) => (
                      <div key={k} style={{ display: "contents" }}>
                        <dt>{feldName(k, lang)}</dt>
                        <dd>
                          <b>{zeigeWert(v, lang)}</b>
                        </dd>
                      </div>
                    ),
                  )}
                </dl>
              )}
            </section>
          )}

          {s.entscheidungen.map((e, i) => (
            <section
              key={e.id}
              ref={
                e.id === letzte && !geloescht
                  ? (el) => {
                      neueste.current = el;
                    }
                  : undefined
              }
              className={`ag-blatt ag-glied mit-stempel${frischeEntscheidungen?.has(e.id) ? " ag-frisch" : ""}`}
              data-blatt={next()}
              aria-label={`${t.entscheidung} ${e.schritt}`}
            >
              <Stempel
                e={e}
                frisch={frischeEntscheidungen?.has(e.id) ?? false}
                lang={lang}
              />
              <h3>
                {t.schritt} {e.schritt}: {tx(lang, e.aufgabe)}
              </h3>
              <div className="ag-meta">
                <b>{personName(e.akteur)}</b> ({rollenName(e.rolle, lang)}) ·{" "}
                <b>{datum(e.entschiedenAm, lang)}</b> ·{" "}
                <span
                  className={`ag-vieraugen${e.vierAugenErfuellt ? "" : " nein"}`}
                >
                  {e.vierAugenErfuellt ? t.vierAugenOk : t.vierAugenNein}
                </span>
              </div>
              {e.regel && (
                <div className="ag-regel">
                  <b>{t.regel}:</b> {tx(lang, e.regel)}
                </div>
              )}
              {e.begruendung && (
                <p className="ag-begruendung">
                  {lang === "de" ? "„" : "“"}
                  {tx(lang, e.begruendung)}
                  {lang === "de" ? "“" : "”"}
                </p>
              )}
              <details>
                <summary>{t.standVorher}</summary>
                <dl className="ag-felder">
                  {zustandZeilen(e, s.entscheidungen[i - 1], lang).map((z) => (
                    <div key={z.feld} style={{ display: "contents" }}>
                      <dt className={z.neu ? "neu" : undefined}>{z.feld}</dt>
                      <dd className={z.neu ? "neu" : undefined}>{z.wert}</dd>
                    </div>
                  ))}
                </dl>
              </details>
              <div className="ag-hash">
                {t.siegel} {kurzHash(e.hash, lang)} ← {t.vorgaenger}{" "}
                {kurzHash(e.vorgaengerHash, lang)} · {t.logPosition}{" "}
                {e.logPosition}
              </div>
            </section>
          ))}

          {s.abgeschlossenAm && (
            <section className="ag-blatt" data-blatt={next()}>
              <h3>
                {t.abschluss}:{" "}
                {s.ergebnis
                  ? tx(lang, s.ergebnis)
                  : statusLabel(s.status, lang)}
              </h3>
              <div className="ag-meta">
                <b>{datum(s.abgeschlossenAm, lang)}</b>
              </div>
            </section>
          )}

          {s.engineLoeschung && (
            <section
              className="ag-blatt ag-vermerk ag-frisch"
              data-blatt={next()}
              ref={(el) => {
                if (el) neueste.current = el;
              }}
            >
              <h3>{t.vermerk}</h3>
              <div className="ag-meta">
                {t.festgestellt}{" "}
                <b>{datum(s.engineLoeschung.festgestelltAm, lang)}</b> ·{" "}
                {t.quelle}: {tx(lang, s.engineLoeschung.quelle)}
              </div>
              {s.engineLoeschung.hinweis && (
                <p className="ag-begruendung">
                  {tx(lang, s.engineLoeschung.hinweis)}
                </p>
              )}
            </section>
          )}

          <details open={protokollOffen}>
            <summary>{t.protokoll(s.ereignisse.length)}</summary>
            <table className="ag-protokoll">
              <tbody>
                {s.ereignisse.map((ev) => (
                  <tr key={ev.id}>
                    <td className="pos">
                      {ev.partitionId}/{ev.logPosition}
                    </td>
                    <td className="pos">{datum(ev.zeitpunkt, lang)}</td>
                    <td>{tx(lang, ev.zusammenfassung)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </div>
      )}
    </div>
  );
}

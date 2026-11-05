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
  STATUS_LABEL,
  zeigeWert,
  zustandZeilen,
  feldName,
  parseZustand,
} from "../lib/akte-view.js";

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

function Kette({ check, count }: { check: ChainCheck | null; count: number }) {
  if (count === 0) return null;
  if (!check) return <span className="ag-kette">Kette wird geprüft</span>;
  return check.ok ? (
    <span className="ag-kette ok" title="SHA-256 im Browser nachgerechnet">
      ✓ Hash-Kette intakt · {check.count} Siegel
    </span>
  ) : (
    <span className="ag-kette bad">
      ✗ Kette gebrochen bei Schritt {check.schritt} (
      {check.reason === "hash" ? "Inhalt verändert" : "Glied fehlt"})
    </span>
  );
}

function Stempel({ e, frisch }: { e: Entscheidung; frisch: boolean }) {
  const ab = e.entscheidung === "ablehnen";
  return (
    <div
      className={`ag-stempel${ab ? " abgelehnt" : ""}${frisch ? " ag-frisch" : ""}`}
      aria-label={`${entscheidungLabel(e.entscheidung)} von ${personName(e.akteur)}`}
    >
      <div className="wort">{entscheidungLabel(e.entscheidung)}</div>
      <div className="wer">
        gez. {personName(e.akteur)}
        <br />
        {rollenName(e.rolle)}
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
};

export function AkteView({
  state: s,
  frischeEntscheidungen,
  protokollOffen = false,
  kompakt = false,
}: AkteViewProps) {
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
    <div className="ag-akte">
      <div className="ag-deckel">
        <div className="ag-az">{s.aktenzeichen ?? "Aktenzeichen folgt"}</div>
        <div className="ag-status">
          Verfahrensakte
          <strong>{STATUS_LABEL[s.status] ?? s.status}</strong>
          <Kette check={check} count={s.entscheidungen.length} />
        </div>
        <div className="ag-vorhaben">{s.vorhaben ?? "Vorhaben folgt"}</div>
      </div>

      {!s.engine ? (
        <div className="ag-blatt ag-leer" data-blatt="–">
          Noch kein Eintrag. Die Akte füllt sich, sobald die Engine den ersten
          Schritt meldet.
        </div>
      ) : (
        <div className="ag-blaetter">
          <section className="ag-blatt" data-blatt={next()}>
            <h3>Eingang des Antrags</h3>
            <div className="ag-meta">
              eröffnet <b>{datum(s.eroeffnetAm)}</b> · Camunda-Instanz{" "}
              <b>{s.engine.processInstanceKey}</b> · Prozess{" "}
              {s.engine.bpmnProcessId} v{s.engine.version ?? "?"}
            </div>
            {!kompakt && (
              <dl className="ag-felder">
                {Object.entries(eroeffnung).map(([k, v]) => (
                  <div key={k} style={{ display: "contents" }}>
                    <dt>{feldName(k)}</dt>
                    <dd>{zeigeWert(v)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          {regel && (
            <section className="ag-blatt" data-blatt={next()}>
              <h3>Regelauswertung: {regel.decisionName ?? regel.decisionId}</h3>
              <div className="ag-meta">
                ausgewertet <b>{datum(regel.ausgewertetAm)}</b> · DMN{" "}
                {regel.decisionId} v{regel.decisionVersion ?? "?"} · Treffer{" "}
                <b>
                  {regel.treffer
                    .map((t) => `${t.regelId} (Zeile ${t.regelIndex})`)
                    .join(", ") || "keiner"}
                </b>
              </div>
              {kompakt ? (
                <div className="ag-regel">
                  {zeigeWert(parseZustand(regel.ergebnis))}
                </div>
              ) : (
                <dl className="ag-felder">
                  {regel.eingaben.map((i) => (
                    <div key={i.name} style={{ display: "contents" }}>
                      <dt>Eingabe {i.name}</dt>
                      <dd>{i.wert}</dd>
                    </div>
                  ))}
                  {Object.entries(parseZustand(regel.ergebnis)).map(
                    ([k, v]) => (
                      <div key={k} style={{ display: "contents" }}>
                        <dt>{feldName(k)}</dt>
                        <dd>
                          <b>{zeigeWert(v)}</b>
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
              aria-label={`Entscheidung ${e.schritt}`}
            >
              <Stempel
                e={e}
                frisch={frischeEntscheidungen?.has(e.id) ?? false}
              />
              <h3>
                Schritt {e.schritt}: {e.aufgabe}
              </h3>
              <div className="ag-meta">
                <b>{personName(e.akteur)}</b> ({rollenName(e.rolle)}) ·{" "}
                <b>{datum(e.entschiedenAm)}</b> ·{" "}
                <span
                  className={`ag-vieraugen${e.vierAugenErfuellt ? "" : " nein"}`}
                >
                  {e.vierAugenErfuellt
                    ? "Vier-Augen-Prinzip gewahrt"
                    : "Vier-Augen-Prinzip verletzt"}
                </span>
              </div>
              {e.regel && (
                <div className="ag-regel">
                  <b>Regel:</b> {e.regel}
                </div>
              )}
              {e.begruendung && (
                <p className="ag-begruendung">„{e.begruendung}“</p>
              )}
              <details>
                <summary>Stand vor der Entscheidung</summary>
                <dl className="ag-felder">
                  {zustandZeilen(e, s.entscheidungen[i - 1]).map((z) => (
                    <div key={z.feld} style={{ display: "contents" }}>
                      <dt className={z.neu ? "neu" : undefined}>{z.feld}</dt>
                      <dd className={z.neu ? "neu" : undefined}>{z.wert}</dd>
                    </div>
                  ))}
                </dl>
              </details>
              <div className="ag-hash">
                Siegel {kurzHash(e.hash)} ← Vorgänger{" "}
                {kurzHash(e.vorgaengerHash)} · Engine-Log Position{" "}
                {e.logPosition}
              </div>
            </section>
          ))}

          {s.abgeschlossenAm && (
            <section className="ag-blatt" data-blatt={next()}>
              <h3>Abschluss: {s.ergebnis ?? STATUS_LABEL[s.status]}</h3>
              <div className="ag-meta">
                <b>{datum(s.abgeschlossenAm)}</b>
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
              <h3>Vermerk: Die Engine hat diesen Vorgang gelöscht</h3>
              <div className="ag-meta">
                festgestellt <b>{datum(s.engineLoeschung.festgestelltAm)}</b> ·
                Quelle: {s.engineLoeschung.quelle}
              </div>
              {s.engineLoeschung.hinweis && (
                <p className="ag-begruendung">{s.engineLoeschung.hinweis}</p>
              )}
            </section>
          )}

          <details open={protokollOffen}>
            <summary>
              Engine-Protokoll: {s.ereignisse.length} exportierte Records
            </summary>
            <table className="ag-protokoll">
              <tbody>
                {s.ereignisse.map((ev) => (
                  <tr key={ev.id}>
                    <td className="pos">
                      {ev.partitionId}/{ev.logPosition}
                    </td>
                    <td className="pos">{datum(ev.zeitpunkt)}</td>
                    <td>{ev.zusammenfassung}</td>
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

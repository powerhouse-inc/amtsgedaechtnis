/**
 * Headless proof of the three beats against the real stack:
 *   DISPATCH  a Bauantrag runs through three human approvals in Camunda 8
 *   DESTROY   the completed instance is deleted (POST …/deletion)
 *   REPLAY    Camunda returns 404 — the Verfahrensakte in Powerhouse still
 *             holds the full chain: actor, time, rule, prior state, intact hashes.
 * Exits non-zero on the first broken promise.
 */
import {
  verifyChain,
  webCryptoSha256,
  type SealableEntscheidung,
} from "../lib/akte-hash.js";
import {
  akteFor,
  antragStellen,
  BEAMTE,
  camunda,
  camundaSicht,
  decideStep,
  demoAntrag,
  loeschen,
  processFiles,
  waitFor,
  type ElementId,
} from "./demo-lib.js";

const t0 = Date.now();
const step = (m: string) =>
  console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s] ${m}`);
function check(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(`✗ ${message}`);
  console.log(`         ✓ ${message}`);
}

type State = {
  aktenzeichen: string | null;
  status: string;
  ergebnis: string | null;
  entscheidungen: (SealableEntscheidung & { hash: string })[];
  regelauswertungen: { id: string; treffer: { regelId: string }[] }[];
  engineLoeschung: { quelle: string; hinweis: string | null } | null;
  ereignisse: { zusammenfassung: string }[];
};

async function main() {
  if (process.argv.includes("--deploy")) {
    step("BPMN + DMN deployen");
    await camunda().deploy(processFiles());
  }

  const antrag = demoAntrag();
  step(`DISPATCH · Bauantrag ${antrag.aktenzeichen} stellen`);
  const pik = await antragStellen(antrag);
  step(`Camunda-Instanz ${pik}`);

  for (const el of Object.keys(BEAMTE) as ElementId[]) {
    const key = await decideStep(pik, el);
    step(
      `${BEAMTE[el].name} (${BEAMTE[el].rolle}): freigeben · Aufgabe ${key}`,
    );
  }

  const akte = await waitFor(
    "Akte abgeschlossen in Powerhouse",
    async () => {
      const a = await akteFor(pik);
      return a && a.status === "ABGESCHLOSSEN" ? a : null;
    },
    60_000,
  );
  let s = JSON.parse(akte.state) as State;
  step(`Akte ${akte.documentId}: ${s.entscheidungen.length} Entscheidungen`);
  check(s.aktenzeichen === antrag.aktenzeichen, "Aktenzeichen in der Akte");
  check(
    s.ergebnis === "Baugenehmigung erteilt",
    "Ergebnis: Baugenehmigung erteilt",
  );

  const before = await camundaSicht(pik);
  check(
    before.gefunden && before.instanz?.state === "COMPLETED",
    "Camunda zeigt die Instanz als COMPLETED",
  );

  step("DESTROY · POST /v2/process-instances/{key}/deletion");
  const del = await loeschen(pik);
  step(`${del.message} (${del.dauerMs} ms)`);

  step("REPLAY");
  const after = await camundaSicht(pik);
  check(
    after.erreichbar && !after.gefunden,
    "Camunda: Instanz existiert nicht mehr (404)",
  );

  const final = await waitFor("Löschung in der Akte", async () => {
    const a = await akteFor(pik);
    return a?.engineGeloescht ? a : null;
  });
  s = JSON.parse(final.state) as State;
  check(
    s.entscheidungen.length === 3,
    "drei Entscheidungen überleben die Löschung",
  );
  const expected = Object.values(BEAMTE).map((b) => b.akteur);
  check(
    s.entscheidungen.map((e) => e.akteur).join() === expected.join(),
    `Akteure: ${expected.join(" → ")}`,
  );
  check(
    s.entscheidungen.every((e) => e.entschiedenAm && e.vorherigerZustand),
    "jede Entscheidung mit Zeitpunkt und vorherigem Zustand",
  );
  check(
    s.entscheidungen[1].regel?.includes("§ 63 BauO Bln"),
    `Regel der Prüfung: ${s.entscheidungen[1].regel}`,
  );
  check(
    s.regelauswertungen[0]?.treffer[0]?.regelId === "regel_gk_1_3",
    "DMN-Treffer regel_gk_1_3 belegt",
  );
  check(
    s.entscheidungen.every((e) => e.vierAugenErfuellt),
    "Vier-Augen-Prinzip erfüllt",
  );
  const chain = await verifyChain(s.entscheidungen, webCryptoSha256);
  check(chain.ok, "Hash-Kette mit WebCrypto nachgerechnet: intakt");
  check(
    s.engineLoeschung !== null,
    `Löschung festgehalten: ${s.engineLoeschung?.quelle}`,
  );
  check(
    s.ereignisse.some((e) => e.zusammenfassung.includes("HISTORY_DELETION")),
    "Exporter hat die Löschung selbst gemeldet (HISTORY_DELETION)",
  );
  step(
    `fertig — ${final.operationen} Operationen in der Akte, Camunda: nichts`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

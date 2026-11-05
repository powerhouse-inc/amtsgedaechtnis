/**
 * Shared bits of the demo scripts: ports, the GraphQL client for the
 * amtsgedaechtnis-api subgraph, the invented case and the invented officials.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CamundaClient, camundaConfigFromEnv } from "../lib/camunda/client.js";

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const SWITCHBOARD_URL =
  process.env.SWITCHBOARD_URL ?? "http://127.0.0.1:7633";
export const CONNECT_URL = process.env.CONNECT_URL ?? "http://localhost:2633";
export const CAMUNDA_URL =
  process.env.CAMUNDA_REST_URL ?? "http://127.0.0.1:8080";
export const API_PATH = "/graphql/amtsgedaechtnis-api";

export const camunda = () => new CamundaClient(camundaConfigFromEnv());

export const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const errorText = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

export async function gql<T>(
  query: string,
  variables: Record<string, unknown> = {},
  timeoutMs = 90_000,
): Promise<T> {
  const res = await fetch(`${SWITCHBOARD_URL}${API_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = (await res.json().catch(() => ({}))) as {
    data?: T;
    errors?: { message: string }[];
  };
  if (body.errors?.length)
    throw new Error(body.errors.map((e) => e.message).join("; "));
  if (!res.ok || !body.data) throw new Error(`GraphQL: HTTP ${res.status}`);
  return body.data;
}

export async function waitFor<T>(
  what: string,
  probe: () => Promise<T | null | undefined | false>,
  timeoutMs = 60_000,
  everyMs = 500,
): Promise<T> {
  const until = Date.now() + timeoutMs;
  let last: unknown;
  for (;;) {
    try {
      const v = await probe();
      if (v) return v;
    } catch (err) {
      last = err;
    }
    if (Date.now() > until)
      throw new Error(
        `Zeitüberschreitung: ${what}${last ? ` (${errorText(last)})` : ""}`,
      );
    await sleep(everyMs);
  }
}

export function processFiles() {
  return ["baugenehmigung.bpmn", "verfahrensart.dmn"].map((name) => ({
    name,
    content: readFileSync(join(ROOT, "processes", name), "utf8"),
  }));
}

/** The invented Bauantrag. Personal data is pseudonymous on purpose. */
export function demoAntrag(n = Math.floor(Math.random() * 9000) + 1000) {
  return {
    aktenzeichen: `BA-2026-0${n}`,
    vorhaben: "Neubau Kindertagesstätte mit 4 Gruppen",
    grundstueck: "Musterstraße 12, 12345 Berlin (Flur 3, Flurstück 471)",
    antragsteller: "Antragsteller A-7F3C (pseudonymisiert)",
    gebaeudeklasse: 3,
    sonderbau: false,
  };
}

/** The invented officials, one per user task. */
export const BEAMTE = {
  vollstaendigkeit: {
    akteur: "sabine.kuehn",
    name: "Sabine Kühn",
    rolle: "Sachbearbeitung",
    begruendung:
      "Bauvorlagen vollständig, Lageplan und Bauzeichnungen liegen vor.",
  },
  pruefung: {
    akteur: "tarek.okafor",
    name: "Dr. Tarek Okafor",
    rolle: "Bauaufsicht",
    begruendung:
      "Vorhaben planungsrechtlich zulässig (§ 34 BauGB), keine Abweichungen erforderlich.",
  },
  freigabe: {
    akteur: "miriam.hoffmann",
    name: "Miriam Hoffmann",
    rolle: "Amtsleitung",
    begruendung: "Bescheid geprüft und gezeichnet.",
    ergebnis: "Baugenehmigung erteilt",
  },
} as const;

export type ElementId = keyof typeof BEAMTE;

export type Akte = {
  documentId: string;
  processInstanceKey: string | null;
  aktenzeichen: string | null;
  status: string;
  engineGeloescht: boolean;
  state: string;
  operationen: number;
};

export type CamundaSicht = {
  erreichbar: boolean;
  gefunden: boolean;
  fehler: string | null;
  instanz: { state: string } | null;
  aufgaben: {
    userTaskKey: string;
    elementId: string;
    state: string;
    assignee: string | null;
  }[];
};

const AKTE_FIELDS =
  "documentId processInstanceKey aktenzeichen status engineGeloescht state operationen";

export async function akteFor(pik: string): Promise<Akte | null> {
  const r = await gql<{ amtsgedaechtnisApi: { akte: Akte | null } }>(
    `query ($k: String!) { amtsgedaechtnisApi { akte(processInstanceKey: $k) { ${AKTE_FIELDS} } } }`,
    { k: pik },
  );
  return r.amtsgedaechtnisApi.akte;
}

export async function camundaSicht(pik: string): Promise<CamundaSicht> {
  const r = await gql<{ amtsgedaechtnisApi: { camunda: CamundaSicht } }>(
    `query ($k: String!) { amtsgedaechtnisApi { camunda(processInstanceKey: $k) {
      erreichbar gefunden fehler instanz { state } aufgaben { userTaskKey elementId state assignee } } } }`,
    { k: pik },
  );
  return r.amtsgedaechtnisApi.camunda;
}

type Outcome = {
  ok: boolean;
  message: string;
  processInstanceKey?: string;
  dauerMs?: number;
};

function must(o: Outcome): Outcome {
  if (!o.ok) throw new Error(o.message);
  return o;
}

export async function antragStellen(antrag = demoAntrag()): Promise<string> {
  const r = await gql<{ amtsgedaechtnisApiAntragStellen: Outcome }>(
    `mutation ($a: AmtsgedaechtnisApiAntragInput!) { amtsgedaechtnisApiAntragStellen(antrag: $a) { ok message processInstanceKey } }`,
    { a: antrag },
  );
  return must(r.amtsgedaechtnisApiAntragStellen).processInstanceKey!;
}

export async function entscheiden(
  userTaskKey: string,
  elementId: ElementId,
  entscheidung = "freigeben",
): Promise<void> {
  const b = BEAMTE[elementId];
  const r = await gql<{ amtsgedaechtnisApiEntscheiden: Outcome }>(
    `mutation ($k: String!, $a: String!, $e: String!, $b: String, $r: String) {
      amtsgedaechtnisApiEntscheiden(userTaskKey: $k, akteur: $a, entscheidung: $e, begruendung: $b, ergebnis: $r) { ok message } }`,
    {
      k: userTaskKey,
      a: b.akteur,
      e: entscheidung,
      b: b.begruendung,
      r: "ergebnis" in b ? b.ergebnis : null,
    },
  );
  must(r.amtsgedaechtnisApiEntscheiden);
}

export async function loeschen(pik: string): Promise<Outcome> {
  const r = await gql<{ amtsgedaechtnisApiLoeschen: Outcome }>(
    `mutation ($k: String!) { amtsgedaechtnisApiLoeschen(processInstanceKey: $k) { ok message dauerMs } }`,
    { k: pik },
    120_000,
  );
  return must(r.amtsgedaechtnisApiLoeschen);
}

/** Waits for the open user task of an element and decides it. */
export async function decideStep(pik: string, elementId: ElementId) {
  const task = await waitFor(`Aufgabe ${elementId} in Camunda`, async () => {
    const s = await camundaSicht(pik);
    return s.aufgaben.find(
      (t) => t.elementId === elementId && t.state === "CREATED",
    );
  });
  await entscheiden(task.userTaskKey, elementId);
  return task.userTaskKey;
}

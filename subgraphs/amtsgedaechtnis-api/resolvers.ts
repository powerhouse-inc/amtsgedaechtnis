/**
 * amtsgedaechtnis-api: the exporter's receiving end (ingestZeebeRecords), the
 * Akten read side, and a thin Camunda bridge for the Bühne — Camunda's REST
 * API is called server-side only.
 */
import { type BaseSubgraph, type Context } from "@powerhousedao/reactor-api";
import {
  recordEngineDeletion,
  recordEngineEvent,
  type VerfahrensakteDocument,
} from "document-models/verfahrensakte/v1";
import {
  CamundaClient,
  CamundaHttpError,
  camundaConfigFromEnv,
} from "../../lib/camunda/client.js";
import { reactorVaultStore } from "./gedaechtnis-store.js";
import { Gedaechtnis, type AkteRef } from "./gedaechtnis.js";
import { Ingestor } from "./ingest.js";
import { listAkten, reactorStore } from "./store.js";

export const PROCESS_ID = "baugenehmigung";

/** Camunda keys are decimal integers; anything else never reaches a URL. */
const KEY = /^\d{1,20}$/;

const errorText = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

export type ResolverDeps = {
  camunda: CamundaClient;
  ingestor: Ingestor;
  gedaechtnis: Gedaechtnis;
  operateBase: string;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  deletionTimeoutMs: number;
};

function envDeps(): ResolverDeps {
  const config = camundaConfigFromEnv();
  const ids = (process.env.AMTSGEDAECHTNIS_PROCESS_IDS ?? PROCESS_ID)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    camunda: new CamundaClient(config),
    ingestor: new Ingestor({
      bpmnProcessIds: ids,
      log: (m) => console.log(`[amtsgedaechtnis] ${m}`),
    }),
    gedaechtnis: new Gedaechtnis((m) => console.log(`[amtsgedaechtnis] ${m}`)),
    operateBase: process.env.CAMUNDA_PUBLIC_URL ?? config.baseUrl,
    now: () => new Date(),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    deletionTimeoutMs: 60_000,
  };
}

function akteView(doc: VerfahrensakteDocument) {
  const s = doc.state.global;
  return {
    documentId: doc.header.id,
    name: doc.header.name ?? null,
    processInstanceKey: s.engine?.processInstanceKey ?? null,
    aktenzeichen: s.aktenzeichen ?? null,
    vorhaben: s.vorhaben ?? null,
    status: s.status,
    engineGeloescht: s.engineLoeschung != null,
    state: JSON.stringify(s),
    operationen: doc.header.revision?.global ?? s.ereignisse.length,
  };
}

const OK = (message: string, extra: Record<string, unknown> = {}) => ({
  ok: true,
  message,
  ...extra,
});
const FAIL = (message: string) => ({ ok: false, message });

export const getResolvers = (
  subgraph: BaseSubgraph,
  overrides: Partial<ResolverDeps> = {},
): Record<string, unknown> => {
  const deps: ResolverDeps = { ...envDeps(), ...overrides };
  void subgraph;

  async function ladeAkten(ctx: Context, ids: string[]): Promise<AkteRef[]> {
    const docs = await Promise.all(
      ids.map((id) =>
        ctx.clients.read.get<VerfahrensakteDocument>(id).catch(() => null),
      ),
    );
    return docs
      .filter((d): d is VerfahrensakteDocument => d !== null)
      .map((d) => ({ id: d.header.id, state: d.state.global }));
  }

  async function findAkte(
    ctx: Context,
    args: { documentId?: string | null; processInstanceKey?: string | null },
  ) {
    let id = args.documentId ?? null;
    if (!id && args.processInstanceKey) {
      id = await deps.ingestor.documentFor(
        args.processInstanceKey,
        reactorStore(ctx.clients),
      );
    }
    if (!id) return null;
    try {
      return await ctx.clients.read.get<VerfahrensakteDocument>(id);
    } catch {
      return null;
    }
  }

  return {
    Query: {
      amtsgedaechtnisApi: () => ({}),
    },
    AmtsgedaechtnisApiSubgraphQueries: {
      akten: async (_p: unknown, _a: unknown, ctx: Context) => {
        const list = await listAkten(ctx.clients.read);
        const docs = await Promise.all(
          list.map((a) =>
            ctx.clients.read
              .get<VerfahrensakteDocument>(a.documentId)
              .catch(() => null),
          ),
        );
        return docs
          .filter((d): d is VerfahrensakteDocument => d !== null)
          .map(akteView)
          .sort((a, b) =>
            (b.processInstanceKey ?? "").localeCompare(
              a.processInstanceKey ?? "",
            ),
          );
      },
      akte: async (
        _p: unknown,
        args: { documentId?: string; processInstanceKey?: string },
        ctx: Context,
      ) => {
        const doc = await findAkte(ctx, args);
        return doc ? akteView(doc) : null;
      },
      camunda: async (_p: unknown, args: { processInstanceKey: string }) => {
        const key = args.processInstanceKey;
        const operateUrl = `${deps.operateBase}/operate/processes/${key}`;
        try {
          const instanz = await deps.camunda.getInstance(key);
          if (!instanz) {
            return {
              erreichbar: true,
              gefunden: false,
              operateUrl,
              instanz: null,
              aufgaben: [],
              elemente: [],
              fehler: null,
            };
          }
          const [aufgaben, elemente] = await Promise.all([
            deps.camunda.userTasks(key).catch(() => []),
            deps.camunda.elementInstances(key).catch(() => []),
          ]);
          return {
            erreichbar: true,
            gefunden: true,
            operateUrl,
            fehler: null,
            instanz,
            aufgaben: aufgaben.map((t) => ({
              ...t,
              candidateGroups: t.candidateGroups ?? [],
            })),
            elemente,
          };
        } catch (err) {
          return {
            erreichbar: false,
            gefunden: false,
            operateUrl,
            instanz: null,
            aufgaben: [],
            elemente: [],
            fehler: errorText(err),
          };
        }
      },
    },
    Mutation: {
      ingestZeebeRecords: async (
        _p: unknown,
        args: { records: string[] },
        ctx: Context,
      ) => {
        const result = await deps.ingestor.ingest(
          args.records,
          reactorStore(ctx.clients),
        );
        // Ack follows the Akte, not the vault: a vault failure is logged and
        // made good on the next ingest or Abgleich.
        const gedaechtnis = await deps.gedaechtnis.sync(
          await ladeAkten(ctx, result.documents),
          reactorVaultStore(ctx.clients),
        );
        return { ...result, gedaechtnis };
      },

      amtsgedaechtnisApiGedaechtnisAbgleichen: async (
        _p: unknown,
        _a: unknown,
        ctx: Context,
      ) => {
        deps.gedaechtnis.invalidate();
        const ids = (await listAkten(ctx.clients.read)).map(
          (a) => a.documentId,
        );
        return deps.gedaechtnis.sync(
          await ladeAkten(ctx, ids),
          reactorVaultStore(ctx.clients),
        );
      },

      amtsgedaechtnisApiAntragStellen: async (
        _p: unknown,
        args: {
          antrag: {
            aktenzeichen: string;
            vorhaben: string;
            grundstueck: string;
            antragsteller: string;
            gebaeudeklasse: number;
            sonderbau: boolean;
          };
        },
      ) => {
        try {
          const { processInstanceKey } = await deps.camunda.startInstance(
            PROCESS_ID,
            { ...args.antrag, eingangAm: deps.now().toISOString() },
          );
          return OK(`Verfahren ${args.antrag.aktenzeichen} gestartet`, {
            processInstanceKey,
          });
        } catch (err) {
          return FAIL(`Camunda: ${errorText(err)}`);
        }
      },

      amtsgedaechtnisApiEntscheiden: async (
        _p: unknown,
        args: {
          userTaskKey: string;
          akteur: string;
          entscheidung: string;
          begruendung?: string | null;
          ergebnis?: string | null;
        },
      ) => {
        if (!KEY.test(args.userTaskKey))
          return FAIL("Ungültiger Aufgabenschlüssel");
        try {
          await deps.camunda.assign(args.userTaskKey, args.akteur);
          const variables: Record<string, unknown> = {
            entscheidung: args.entscheidung,
            begruendung: args.begruendung ?? "",
          };
          if (args.ergebnis) variables.ergebnis = args.ergebnis;
          await deps.camunda.complete(
            args.userTaskKey,
            variables,
            args.entscheidung,
          );
          return OK(`${args.akteur}: ${args.entscheidung}`);
        } catch (err) {
          return FAIL(`Camunda: ${errorText(err)}`);
        }
      },

      amtsgedaechtnisApiLoeschen: async (
        _p: unknown,
        args: { processInstanceKey: string },
        ctx: Context,
      ) => {
        const key = args.processInstanceKey;
        if (!KEY.test(key)) return FAIL("Ungültiger Instanzschlüssel");
        // Only instances of the demo process that already have an Akte.
        if (!(await findAkte(ctx, { processInstanceKey: key })))
          return FAIL(`Zur Instanz ${key} gibt es keine Verfahrensakte`);
        const started = deps.now().getTime();
        try {
          const inst = await deps.camunda.getInstance(key);
          if (!inst) return FAIL(`Camunda kennt die Instanz ${key} nicht`);
          if (inst.processDefinitionId !== PROCESS_ID)
            return FAIL(`Instanz ${key} gehört nicht zu ${PROCESS_ID}`);
          if (inst.state === "ACTIVE")
            return FAIL(
              "Camunda löscht nur abgeschlossene oder abgebrochene Instanzen",
            );
          await deps.camunda.deleteInstance(key);
        } catch (err) {
          const status = err instanceof CamundaHttpError ? err.status : null;
          return FAIL(
            `Löschen abgelehnt${status ? ` (HTTP ${status})` : ""}: ${errorText(err)}`,
          );
        }
        // Deletion runs asynchronously: wait until the read side forgets.
        let gone = false;
        while (deps.now().getTime() - started < deps.deletionTimeoutMs) {
          if (!(await deps.camunda.getInstance(key).catch(() => "x"))) {
            gone = true;
            break;
          }
          await deps.sleep(500);
        }
        const dauerMs = deps.now().getTime() - started;
        const doc = await findAkte(ctx, { processInstanceKey: key });
        if (doc) {
          const at = deps.now().toISOString();
          const hinweis = gone
            ? `GET /v2/process-instances/${key} → 404 nach ${dauerMs} ms`
            : `Löschung beauftragt; nach ${dauerMs} ms noch sichtbar`;
          // The exporter usually reports the deletion first (HISTORY_DELETION);
          // the read side's 404 goes into the timeline either way.
          const h = await ctx.clients.write.execute(doc.header.id, "main", [
            recordEngineDeletion({
              festgestelltAm: at,
              quelle: `POST /v2/process-instances/${key}/deletion`,
              hinweis,
            }),
            recordEngineEvent({
              partitionId: 0,
              logPosition: `rest-${key}-${gone ? "404" : "pending"}`,
              valueType: "REST_API",
              intent: gone ? "NOT_FOUND" : "STILL_VISIBLE",
              zeitpunkt: at,
              zusammenfassung: gone
                ? `Camunda-REST/Operate: Instanz nicht mehr auffindbar (404 nach ${dauerMs} ms)`
                : `Camunda-REST/Operate: Instanz nach ${dauerMs} ms noch sichtbar`,
            }),
          ]);
          await h.readable;
        }
        return gone
          ? OK(`Instanz ${key} in Camunda gelöscht`, {
              processInstanceKey: key,
              dauerMs,
            })
          : OK(`Löschung beauftragt, Instanz noch sichtbar`, {
              processInstanceKey: key,
              dauerMs,
            });
      },
    },
  };
};

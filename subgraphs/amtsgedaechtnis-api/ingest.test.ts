import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  reducer,
  utils,
  type VerfahrensakteAction,
  type VerfahrensakteDocument,
} from "document-models/verfahrensakte/v1";
import { describe, expect, it } from "vitest";
import { Ingestor, type AkteStore } from "./ingest.js";

const SAMPLES = join(__dirname, "../../exporter/src/test/resources/samples");
const run = readFileSync(join(SAMPLES, "full-run.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean);

function memoryStore() {
  const docs = new Map<string, VerfahrensakteDocument>();
  let n = 0;
  const named = new Map<string, string>();
  const executed: VerfahrensakteAction[][] = [];
  const store: AkteStore = {
    // like the reactor scan: by engine reference, else by the Akte's name
    scan: async () => new Map([...named].map(([id, pik]) => [pik, id])),
    create: async (pik) => {
      const id = `doc-${++n}`;
      named.set(id, pik);
      docs.set(id, utils.createDocument());
      return id;
    },
    load: async (id) => docs.get(id)!,
    execute: async (id, actions) => {
      executed.push(actions);
      let d = docs.get(id)!;
      for (const a of actions) d = reducer(d, a);
      docs.set(id, d);
      return d.operations.global
        .slice(-actions.length)
        .filter((o) => o.error)
        .map((o) => String(o.error));
    },
  };
  return { store, docs, executed };
}

describe("Ingestor on a real Camunda 8.10.8 run", () => {
  it("turns the exported records into one complete Verfahrensakte", async () => {
    const { store, docs } = memoryStore();
    const ingestor = new Ingestor();
    // in exporter-sized batches
    for (let i = 0; i < run.length; i += 10) {
      await ingestor.ingest(run.slice(i, i + 10), store);
    }
    expect(docs.size).toBe(1);
    const s = [...docs.values()][0].state.global;
    expect(s.engine?.bpmnProcessId).toBe("antrag-pruefung");
    expect(s.status).toBe("ABGESCHLOSSEN");
    expect(s.regelauswertungen).toHaveLength(1);
    expect(s.regelauswertungen[0].treffer[0]).toEqual({
      regelId: "r2",
      regelIndex: 2,
    });
    expect(s.aufgaben).toHaveLength(1);
    expect(s.entscheidungen).toHaveLength(1);
    expect(s.entscheidungen[0]).toMatchObject({
      akteur: "sachbearbeiterin.mueller",
      entscheidung: "approve",
      begruendung: "Unterlagen vollständig",
      schritt: 1,
    });
    expect(JSON.parse(s.entscheidungen[0].vorherigerZustand)).toHaveProperty(
      "einstufung",
      "vertieft",
    );
    expect(s.engineLoeschung?.quelle).toContain("HISTORY_DELETION.DELETED");
    expect(s.variablen.map((v) => v.name)).toContain("begruendung");
  });

  it("is idempotent when the exporter re-sends everything after a restart", async () => {
    const { store, docs } = memoryStore();
    const ingestor = new Ingestor();
    await ingestor.ingest(run, store);
    const once = structuredClone([...docs.values()][0].state.global);
    // fresh ingestor (switchboard restart) + full replay
    const again = new Ingestor();
    const scanned = new Map([[once.engine!.processInstanceKey, "doc-1"]]);
    await again.ingest(run, { ...store, scan: async () => scanned });
    expect([...docs.values()][0].state.global).toEqual(once);
    expect(docs.size).toBe(1);
  });

  it("filters by bpmnProcessId and reports what it did", async () => {
    const { store, docs } = memoryStore();
    const r = await new Ingestor({ bpmnProcessIds: ["andere"] }).ingest(
      [...run, "kein json"],
      store,
    );
    expect(docs.size).toBe(0);
    expect(r.translated).toBe(0);
    expect(r.ignored).toBe(run.length + 1);
    expect(r.lastPosition).toBe(
      String(
        Math.max(
          ...run.map((l) => (JSON.parse(l) as { position: number }).position),
        ),
      ),
    );
  });

  it("serialises concurrent batches and reloads after a failed write", async () => {
    const { store, docs } = memoryStore();
    let fail = true;
    const flaky: AkteStore = {
      ...store,
      execute: async (id, a) => {
        if (fail) {
          fail = false;
          throw new Error("reactor down");
        }
        return store.execute(id, a);
      },
    };
    const ingestor = new Ingestor();
    const first = ingestor.ingest(run.slice(0, 20), flaky);
    const second = ingestor.ingest(run.slice(20), flaky);
    await expect(first).rejects.toThrow("reactor down");
    await second;
    // the exporter retries the failed batch
    await ingestor.ingest(run.slice(0, 20), flaky);
    const s = [...docs.values()][0].state.global;
    expect(s.engineLoeschung).not.toBeNull();
    expect(s.engine).not.toBeNull();
  });
  it("opens a new Akte when a wiped engine reuses an instance key", async () => {
    const { store, docs } = memoryStore();
    const ingestor = new Ingestor();
    await ingestor.ingest(run, store);
    // Camunda wiped and restarted: same keys and positions, later timestamps
    const later = run.map((l) => {
      const r = JSON.parse(l) as { timestamp: number };
      r.timestamp += 86_400_000;
      return JSON.stringify(r);
    });
    await ingestor.ingest(later, store);
    expect(docs.size).toBe(2);
    const [first, second] = [...docs.values()].map((d) => d.state.global);
    expect(first.entscheidungen).toHaveLength(1);
    expect(second.entscheidungen).toHaveLength(1);
    expect(second.eroeffnetAm! > first.eroeffnetAm!).toBe(true);
    // a replay of the second life still lands in the second Akte
    await ingestor.ingest(later, store);
    expect(docs.size).toBe(2);
  });
});

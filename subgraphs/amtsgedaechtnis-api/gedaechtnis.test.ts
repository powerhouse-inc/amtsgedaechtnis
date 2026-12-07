import {
  reducer as noteReducer,
  utils as noteUtils,
  type KnowledgeNoteDocument,
} from "@powerhousedao/knowledge-note/document-models/knowledge-note";
import {
  reducer as sourceReducer,
  utils as sourceUtils,
  type SourceDocument,
} from "@powerhousedao/knowledge-note/document-models/source";
import { describe, expect, it } from "vitest";
import {
  akte,
  ENTSCHEIDUNG_1,
  ENTSCHEIDUNG_2,
} from "../../lib/gedaechtnis/fixture.js";
import { Gedaechtnis, type VaultStore } from "./gedaechtnis.js";

/** A vault in memory, scanned the way the reactor store scans it. */
function memoryVault() {
  const notes = new Map<string, KnowledgeNoteDocument>();
  const sources = new Map<string, SourceDocument>();
  const relationships: { sourceId: string; targetId: string; type: string }[] =
    [];
  let n = 0;
  let failNext = false;
  const store: VaultStore = {
    async scan() {
      const quellen = new Map(
        [...sources].map(([id, d]) => [
          d.state.global.provenance!.url!.slice("akte:".length),
          { id, status: d.state.global.status ?? null },
        ]),
      );
      const notizen = new Map(
        [...notes].map(([id, d]) => [d.state.global.provenance!.sessionId!, id]),
      );
      return { quellen, notizen };
    },
    async createSource() {
      const id = `quelle-${++n}`;
      sources.set(id, sourceUtils.createDocument());
      return id;
    },
    async createNote() {
      if (failNext) {
        failNext = false;
        throw new Error("reactor down");
      }
      const id = `notiz-${++n}`;
      notes.set(id, noteUtils.createDocument());
      return id;
    },
    async executeSource(id, actions) {
      let d = sources.get(id)!;
      for (const a of actions) d = sourceReducer(d, a);
      sources.set(id, d);
      return d.operations.global
        .slice(-actions.length)
        .filter((o) => o.error)
        .map((o) => String(o.error));
    },
    async executeNote(id, all) {
      // Relationships live in the reactor, not in the note's state.
      const actions = all.filter((a) => {
        if (a.type !== "ADD_RELATIONSHIP") return true;
        relationships.push({
          sourceId: a.input.sourceId,
          targetId: a.input.targetId,
          type: a.input.relationshipType,
        });
        return false;
      }) as Exclude<(typeof all)[number], { type: "ADD_RELATIONSHIP" }>[];
      let d = notes.get(id)!;
      for (const a of actions) d = noteReducer(d, a);
      notes.set(id, d);
      return d.operations.global
        .slice(-actions.length)
        .filter((o) => o.error)
        .map((o) => String(o.error));
    },
  };
  return {
    store,
    notes,
    sources,
    relationships,
    failOnce: () => {
      failNext = true;
    },
  };
}

describe("Gedaechtnis.sync", () => {
  it("writes one source per Akte and one note per decision, linked both ways", async () => {
    const { store, notes, sources, relationships } = memoryVault();
    const g = new Gedaechtnis();
    const r = await g.sync([{ id: "akte-1", state: akte() }], store);

    expect(r).toEqual({ quellen: 1, notizen: 1, fehler: [] });
    const [[quelleId, quelle]] = [...sources];
    const [[notizId, notiz]] = [...notes];
    expect(quelle.state.global.extractedClaims).toEqual([notizId]);
    expect(quelle.state.global.status).toBe("EXTRACTING");
    expect(relationships).toEqual([
      { sourceId: notizId, targetId: quelleId, type: "DERIVED_FROM" },
    ]);
    expect(notiz.state.global.status).toBe("IN_REVIEW");
  });

  it("adds the next decision to the same source and closes it with the case", async () => {
    const { store, notes, sources, relationships } = memoryVault();
    const g = new Gedaechtnis();
    await g.sync([{ id: "akte-1", state: akte() }], store);
    const r = await g.sync(
      [
        {
          id: "akte-1",
          state: akte({
            status: "ABGELEHNT",
            entscheidungen: [ENTSCHEIDUNG_1, ENTSCHEIDUNG_2],
          }),
        },
      ],
      store,
    );
    expect(r).toEqual({ quellen: 0, notizen: 1, fehler: [] });
    expect(notes.size).toBe(2);
    const [erste, zweite] = notes.keys();
    expect(relationships).toContainEqual({
      sourceId: zweite,
      targetId: erste,
      type: "BUILDS_ON",
    });
    const [quelle] = sources.values();
    expect(quelle.state.global.extractedClaims).toHaveLength(2);
    expect(quelle.state.global.status).toBe("EXTRACTED");
  });

  it("is idempotent, also for a fresh instance that only knows the vault", async () => {
    const { store, notes, sources } = memoryVault();
    const ref = { id: "akte-1", state: akte({ status: "ABGESCHLOSSEN" }) };
    await new Gedaechtnis().sync([ref], store);
    const again = await new Gedaechtnis().sync([ref, ref], store);
    expect(again).toEqual({ quellen: 0, notizen: 0, fehler: [] });
    expect(notes.size).toBe(1);
    expect(sources.size).toBe(1);
  });

  it("skips Akten without decisions", async () => {
    const { store, sources } = memoryVault();
    const r = await new Gedaechtnis().sync(
      [{ id: "akte-1", state: akte({ entscheidungen: [] }) }],
      store,
    );
    expect(r.quellen).toBe(0);
    expect(sources.size).toBe(0);
  });

  it("reports a failure, rescans and catches up on the next run", async () => {
    const vault = memoryVault();
    const log: string[] = [];
    const g = new Gedaechtnis((m) => log.push(m));
    const ref = {
      id: "akte-1",
      state: akte({ entscheidungen: [ENTSCHEIDUNG_1, ENTSCHEIDUNG_2] }),
    };
    vault.failOnce();
    const r = await g.sync([ref], vault.store);
    expect(r.fehler).toEqual(["reactor down"]);
    expect(log).toEqual(["Gedächtnis: reactor down"]);

    const r2 = await g.sync([ref], vault.store);
    expect(r2).toEqual({ quellen: 0, notizen: 2, fehler: [] });
    expect(vault.sources.size).toBe(1);
  });

  it("passes reducer errors through", async () => {
    const vault = memoryVault();
    vault.store.executeNote = async () => ["boom"];
    const r = await new Gedaechtnis().sync(
      [{ id: "akte-1", state: akte() }],
      vault.store,
    );
    expect(r.fehler).toEqual(["boom"]);
  });
});

describe("nachScope", () => {
  it("splits a note's actions into same-scope runs, in order", async () => {
    const { notizAnlegen } = await import("../../lib/gedaechtnis/notiz.js");
    const { nachScope } = await import("./gedaechtnis-store.js");
    const plan = notizAnlegen("a", "q", akte(), ENTSCHEIDUNG_1);
    const runs = nachScope([...plan.actions, plan.beziehung("n")]);
    expect(runs.map((r) => [r[0].scope, r.length])).toEqual([
      ["global", plan.actions.length],
      ["document", 1],
    ]);
    expect(nachScope([])).toEqual([]);
  });
});

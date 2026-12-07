/**
 * Der VaultStore auf dem Reactor: ein Knowledge-Vault-Drive ("Amtsgedächtnis ·
 * Wissen"), angelegt mit der Knowledge-Vault-App und deren Ordnern und
 * Singletons (wie `use-drive-init` der App), damit Connect ihn fertig öffnet
 * und der GraphIndexer ihn indiziert.
 */
import { utils as healthReport } from "@powerhousedao/knowledge-note/document-models/health-report";
import {
  utils as knowledgeNote,
  type KnowledgeNoteAction,
  type KnowledgeNoteDocument,
} from "@powerhousedao/knowledge-note/document-models/knowledge-note";
import { utils as pipelineQueue } from "@powerhousedao/knowledge-note/document-models/pipeline-queue";
import {
  utils as source,
  type SourceAction,
  type SourceDocument,
} from "@powerhousedao/knowledge-note/document-models/source";
import { utils as vaultConfig } from "@powerhousedao/knowledge-note/document-models/vault-config";
import type { Context } from "@powerhousedao/reactor-api";
import type { PHDocument } from "document-model";
import type { BeziehungAction } from "../../lib/gedaechtnis/notiz.js";
import type { VaultIndex, VaultStore } from "./gedaechtnis.js";

export const VAULT_NAME = "Amtsgedächtnis · Wissen (DEMO)";
export const VAULT_APP = "knowledge-vault";
const NOTE = "bai/knowledge-note";
const SOURCE = "bai/source";

/** Ordner und Singletons der Knowledge-Vault-App (Eltern zuerst). */
const ORDNER = [
  "knowledge",
  "knowledge/notes",
  "knowledge/inbox",
  "knowledge/insights",
  "sources",
  "projects",
  "ops",
  "ops/sessions",
  "ops/health",
  "ops/queue",
  "self",
  "self/methodology",
];
const SINGLETONS: {
  type: string;
  name: string;
  ordner: string;
  create: () => PHDocument;
}[] = [
  {
    type: "bai/pipeline-queue",
    name: "PipelineQueue",
    ordner: "ops/queue",
    create: () => pipelineQueue.createDocument(),
  },
  {
    type: "bai/health-report",
    name: "HealthReport",
    ordner: "ops/health",
    create: () => healthReport.createDocument(),
  },
  {
    type: "bai/vault-config",
    name: "VaultConfig",
    ordner: "self",
    create: () => vaultConfig.createDocument(),
  },
];

type Clients = Context["clients"];
type DriveNode = {
  id: string;
  name: string;
  kind: string;
  parentFolder?: string | null;
  documentType?: string;
};

async function alleKnoten(clients: Clients, drive: string) {
  const out: DriveNode[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await clients.read.drives.listNodes(
      drive,
      undefined,
      cursor ? { cursor, limit: 200 } : undefined,
    );
    out.push(...(page.results as DriveNode[]));
    if (!page.nextCursor || page.results.length === 0) break;
    cursor = page.nextCursor;
  }
  return out;
}

function ordnerPfade(knoten: DriveNode[]) {
  const folders = knoten.filter((n) => n.kind === "folder");
  const byId = new Map(folders.map((f) => [f.id, f]));
  const pfad = (f: DriveNode): string => {
    const parent = f.parentFolder ? byId.get(f.parentFolder) : undefined;
    return parent ? `${pfad(parent)}/${f.name}` : f.name;
  };
  return new Map(folders.map((f) => [pfad(f), f.id]));
}

type AnyAction = SourceAction | KnowledgeNoteAction | BeziehungAction;

/** Folgen gleicher Scope, in Reihenfolge: ein execute nimmt nur einen Scope. */
export function nachScope(actions: AnyAction[]): AnyAction[][] {
  const runs: AnyAction[][] = [];
  for (const a of actions) {
    const last = runs.at(-1);
    if (last && last[0].scope === a.scope) last.push(a);
    else runs.push([a]);
  }
  return runs;
}

async function execute(clients: Clients, id: string, actions: AnyAction[]) {
  const errors: string[] = [];
  for (const run of nachScope(actions)) {
    const handle = await clients.write.execute(id, "main", run);
    const receipt = await handle.readable;
    const results = (receipt.job.result?.actions ?? []) as {
      kind?: string;
      message?: string;
    }[];
    errors.push(
      ...results
        .filter((r) => r.kind === "reducer-error" || r.kind === "denied")
        .map((r) => `${id}: ${r.kind}: ${r.message ?? ""}`),
    );
  }
  return errors;
}

export function reactorVaultStore(clients: Clients): VaultStore {
  let drive: string | null = null;
  let ordner = new Map<string, string>();

  async function findDrive(): Promise<string | null> {
    const page = await clients.read.find(
      { type: "powerhouse/document-drive" },
      undefined,
      { cursor: "0", limit: 500 },
    );
    const match = page.results
      .filter((d) => {
        const name = (d.state as { global?: { name?: string } }).global?.name;
        return d.header.name === VAULT_NAME || name === VAULT_NAME;
      })
      .sort((a, b) =>
        a.header.createdAtUtcIso.localeCompare(b.header.createdAtUtcIso),
      )[0];
    return match?.header.id ?? null;
  }

  /** Drive, Ordner und Singletons; legt Fehlendes an. */
  async function bereit(): Promise<{ drive: string; knoten: DriveNode[] }> {
    if (!drive) {
      drive = await findDrive();
      if (!drive) {
        const h = await clients.write.drives.create({
          global: { name: VAULT_NAME },
          preferredEditor: VAULT_APP,
        });
        await h.readable;
        drive = h.documentId;
      }
    }
    let knoten = await alleKnoten(clients, drive);
    ordner = ordnerPfade(knoten);
    let neu = false;
    for (const pfad of ORDNER) {
      if (ordner.has(pfad)) continue;
      const i = pfad.lastIndexOf("/");
      const parent = i < 0 ? undefined : ordner.get(pfad.slice(0, i));
      const h = await clients.write.drives.addFolder(
        drive,
        pfad.slice(i + 1),
        parent,
      );
      await h.readable;
      ordner.set(pfad, h.nodeId);
      neu = true;
    }
    const typen = new Set(knoten.map((n) => n.documentType));
    for (const s of SINGLETONS) {
      if (typen.has(s.type)) continue;
      const doc = s.create();
      doc.header.name = s.name;
      const h = await clients.write.drives.addFile(
        drive,
        doc,
        ordner.get(s.ordner),
      );
      await h.readable;
      neu = true;
    }
    if (neu) knoten = await alleKnoten(clients, drive);
    return { drive, knoten };
  }

  async function addFile(doc: PHDocument, name: string, pfad: string) {
    const { drive: d } = drive ? { drive } : await bereit();
    doc.header.name = name;
    const h = await clients.write.drives.addFile(d, doc, ordner.get(pfad));
    await h.readable;
    return h.documentId;
  }

  return {
    async scan(): Promise<VaultIndex> {
      const { knoten } = await bereit();
      const index: VaultIndex = { quellen: new Map(), notizen: new Map() };
      for (const n of knoten) {
        if (n.kind !== "file") continue;
        if (n.documentType === SOURCE) {
          const doc = await clients.read.get<SourceDocument>(n.id);
          const url = doc.state.global.provenance?.url ?? "";
          if (url.startsWith("akte:"))
            index.quellen.set(url.slice("akte:".length), {
              id: n.id,
              status: doc.state.global.status ?? null,
            });
        } else if (n.documentType === NOTE) {
          const doc = await clients.read.get<KnowledgeNoteDocument>(n.id);
          const key = doc.state.global.provenance?.sessionId;
          if (key?.startsWith("akte:")) index.notizen.set(key, n.id);
        }
      }
      return index;
    },
    createSource: (name) => addFile(source.createDocument(), name, "sources"),
    createNote: (name) =>
      addFile(knowledgeNote.createDocument(), name, "knowledge/notes"),
    executeSource: (id, actions) => execute(clients, id, actions),
    executeNote: (id, actions) => execute(clients, id, actions),
  };
}

/**
 * The AkteStore on top of the reactor: Akten are files in one drive
 * (slug `amtsgedaechtnis`, override with AMTSGEDAECHTNIS_DRIVE).
 */
import type { Context } from "@powerhousedao/reactor-api";
import {
  utils,
  type VerfahrensakteAction,
  type VerfahrensakteDocument,
} from "document-models/verfahrensakte/v1";
import type { AkteStore } from "./ingest.js";

export const DOCUMENT_TYPE = "amtsgedaechtnis/verfahrensakte";
/** A fixed, well-known drive id (like Vetra's `vetra-<hash>`): slugs do not resolve on every path. */
export const DRIVE_ID = process.env.AMTSGEDAECHTNIS_DRIVE ?? "amtsgedaechtnis";
export const DRIVE_NAME = "Amtsgedächtnis · Verfahrensakten (DEMO)";

type Clients = Context["clients"];
type ReadClient = Clients["read"];

export const akteName = (pik: string) => `Verfahrensakte · Instanz ${pik}`;
const NAME_PIK = /Instanz (\d+)$/;

let cachedDriveId: string | null = null;

/**
 * The drive's document id; null while it does not exist yet. The well-known
 * id first, then by type and name — `drives.create` assigns its own id and a
 * slug does not resolve on every read path.
 */
async function driveId(read: ReadClient): Promise<string | null> {
  if (cachedDriveId) return cachedDriveId;
  try {
    cachedDriveId = (await read.get(DRIVE_ID)).header.id;
    return cachedDriveId;
  } catch {
    // fall through
  }
  const page = await read.find(
    { type: "powerhouse/document-drive" },
    undefined,
    { cursor: "0", limit: 500 },
  );
  const match = page.results
    .filter((d) => {
      const name = (d.state as { global?: { name?: string } }).global?.name;
      return (
        d.header.slug === DRIVE_ID ||
        d.header.name === DRIVE_NAME ||
        name === DRIVE_NAME
      );
    })
    .sort((a, b) =>
      a.header.createdAtUtcIso.localeCompare(b.header.createdAtUtcIso),
    )[0];
  cachedDriveId = match?.header.id ?? null;
  return cachedDriveId;
}

/** All Verfahrensakten in the drive (read-only; empty when no drive yet). */
export async function listAkten(
  read: ReadClient,
): Promise<{ documentId: string; name: string }[]> {
  const drive = await driveId(read);
  if (!drive) return [];
  const out: { documentId: string; name: string }[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page = await read.drives.listNodes(
      drive,
      undefined,
      cursor ? { cursor, limit: 200 } : undefined,
    );
    for (const n of page.results) {
      if ("documentType" in n && n.documentType === DOCUMENT_TYPE)
        out.push({ documentId: n.id, name: n.name });
    }
    if (!page.nextCursor || page.results.length === 0) break;
    cursor = page.nextCursor;
  }
  return out;
}

/**
 * processInstanceKey → document id. After a Camunda wipe a key can belong to
 * several Akten (one per engine life); the most recently opened one wins.
 */
export async function scanIndex(
  read: ReadClient,
): Promise<Map<string, string>> {
  const index = new Map<string, string>();
  const opened = new Map<string, string>();
  for (const { documentId, name } of await listAkten(read)) {
    let pik: string | null = null;
    let at = "";
    try {
      const doc = await read.get<VerfahrensakteDocument>(documentId);
      pik = doc.state.global.engine?.processInstanceKey ?? null;
      at = doc.state.global.eroeffnetAm ?? "";
    } catch {
      pik = null;
    }
    pik ??= NAME_PIK.exec(name)?.[1] ?? null;
    if (pik && at >= (opened.get(pik) ?? "")) {
      index.set(pik, documentId);
      opened.set(pik, at);
    }
  }
  return index;
}

export function reactorStore(clients: Clients): AkteStore {
  return {
    scan: () => scanIndex(clients.read),
    async create(pik) {
      let drive = await driveId(clients.read);
      if (!drive) {
        const h = await clients.write.drives.create({
          global: { name: DRIVE_NAME },
          id: DRIVE_ID,
          slug: DRIVE_ID,
        });
        await h.readable;
        drive = cachedDriveId = h.documentId;
      }
      const doc = utils.createDocument();
      doc.header.name = akteName(pik);
      const handle = await clients.write.drives.addFile(drive, doc);
      await handle.readable;
      return handle.documentId;
    },
    load: (id) => clients.read.get<VerfahrensakteDocument>(id),
    async execute(id, actions: VerfahrensakteAction[]) {
      const handle = await clients.write.execute(id, "main", actions);
      const receipt = await handle.readable;
      const results = (receipt.job.result?.actions ?? []) as {
        kind?: string;
        message?: string;
      }[];
      return results
        .filter((r) => r.kind === "reducer-error" || r.kind === "denied")
        .map((r) => `${r.kind}: ${r.message ?? ""}`);
    },
  };
}

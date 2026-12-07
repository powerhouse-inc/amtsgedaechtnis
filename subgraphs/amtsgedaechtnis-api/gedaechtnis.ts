/**
 * Hält den Knowledge Vault mit den Verfahrensakten in Gleichschritt: je Akte
 * eine Quelle, je Entscheidung eine Wissensnotiz. Läuft nach jedem Ingest
 * für die berührten Akten und lässt sich für alle Akten nachholen.
 *
 * Fehler hier halten den Ingest nicht auf: die Akte ist die Aufzeichnung, das
 * Gedächtnis ist aus ihr abgeleitet und wird beim nächsten Lauf nachgezogen.
 */
import type { KnowledgeNoteAction } from "@powerhousedao/knowledge-note/document-models/knowledge-note";
import type {
  SourceAction,
  SourceStatus,
} from "@powerhousedao/knowledge-note/document-models/source";
import type { VerfahrensakteState } from "document-models/verfahrensakte/v1";
import {
  type BeziehungAction,
  notizAnlegen,
  notizSchluessel,
  offeneEntscheidungen,
  quelleAnlegen,
  quellenStatus,
  quellenStatusSoll,
  quelleTitel,
  quelleVerweis,
  vorgaenger,
  vorgaengerBeziehung,
} from "../../lib/gedaechtnis/notiz.js";

export type Quelle = { id: string; status: SourceStatus | null };

export type VaultIndex = {
  /** akteId → Quelle */
  quellen: Map<string, Quelle>;
  /** Schlüssel der vorhandenen Notizen (`akte:<id>#<entscheidung>`) → Notiz-Id */
  notizen: Map<string, string>;
};

export type VaultStore = {
  scan(): Promise<VaultIndex>;
  createSource(name: string): Promise<string>;
  createNote(name: string): Promise<string>;
  executeSource(id: string, actions: SourceAction[]): Promise<string[]>;
  executeNote(
    id: string,
    actions: (KnowledgeNoteAction | BeziehungAction)[],
  ): Promise<string[]>;
};

export type AkteRef = { id: string; state: VerfahrensakteState };

export type SyncResult = { quellen: number; notizen: number; fehler: string[] };

export class Gedaechtnis {
  private index: VaultIndex | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly log?: (message: string) => void) {}

  /** Serialisiert: ein Lauf beginnt, wenn der vorige fertig ist. */
  sync(akten: AkteRef[], store: VaultStore): Promise<SyncResult> {
    const run = this.queue.then(() => this.run(akten, store));
    this.queue = run.catch(() => undefined);
    return run;
  }

  invalidate() {
    this.index = null;
  }

  private async run(akten: AkteRef[], store: VaultStore): Promise<SyncResult> {
    const result: SyncResult = { quellen: 0, notizen: 0, fehler: [] };
    try {
      this.index ??= await store.scan();
      for (const akte of akten) await this.akte(akte, store, this.index, result);
    } catch (err) {
      // Der Index kann jetzt vom Vault abweichen: beim nächsten Lauf neu lesen.
      this.invalidate();
      result.fehler.push(err instanceof Error ? err.message : String(err));
    }
    for (const f of result.fehler) this.log?.(`Gedächtnis: ${f}`);
    return result;
  }

  private async akte(
    { id, state }: AkteRef,
    store: VaultStore,
    index: VaultIndex,
    result: SyncResult,
  ) {
    if (state.entscheidungen.length === 0) return;
    const offen = offeneEntscheidungen(id, state, index.notizen);
    let quelle = index.quellen.get(id);

    if (!quelle) {
      const quelleId = await store.createSource(quelleTitel(state));
      quelle = { id: quelleId, status: "INBOX" };
      index.quellen.set(id, quelle);
      result.fehler.push(
        ...(await store.executeSource(quelleId, [quelleAnlegen(id, state)])),
      );
      result.quellen++;
    }

    for (const e of offen) {
      const plan = notizAnlegen(id, quelle.id, state, e);
      const notizId = await store.createNote(plan.name);
      index.notizen.set(plan.schluessel, notizId);
      const v = vorgaenger(state, e);
      const vorgaengerId = v && index.notizen.get(notizSchluessel(id, v.id));
      result.fehler.push(
        ...(await store.executeNote(notizId, [
          ...plan.actions,
          plan.beziehung(notizId),
          ...(vorgaengerId
            ? [vorgaengerBeziehung(notizId, vorgaengerId, e)]
            : []),
        ])),
      );
      result.fehler.push(
        ...(await store.executeSource(quelle.id, [quelleVerweis(notizId)])),
      );
      result.notizen++;
    }

    const soll = quellenStatusSoll(state);
    const schritte = quellenStatus(quelle.status, soll);
    if (schritte.length > 0) {
      result.fehler.push(...(await store.executeSource(quelle.id, schritte)));
      quelle.status = soll;
    }
  }
}

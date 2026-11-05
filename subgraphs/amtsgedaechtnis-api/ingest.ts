/**
 * The receiving end of the Zeebe exporter. Records arrive in log order per
 * partition; each becomes zero or more typed actions on the Verfahrensakte of
 * its process instance (one document per instance, created on first sight).
 *
 * The ingestor keeps a shadow copy of each Akte, advanced with the model's own
 * reducer, so a record can be translated against the state the records before
 * it produced — also within one batch. Batches are processed one at a time.
 */
import {
  reducer,
  utils,
  type VerfahrensakteAction,
  type VerfahrensakteDocument,
} from "document-models/verfahrensakte/v1";
import {
  bpmnProcessIdOf,
  processInstanceKeyOf,
  translate,
  type ZeebeRecord,
} from "../../lib/zeebe/translate.js";

/**
 * Zeebe keys are (partitionId << 51) | counter: from partition 4 on they pass
 * 2^53 and JSON.parse would round them. Unsafe integers stay exact, as text.
 */
export function parseRecord(text: string): ZeebeRecord {
  return JSON.parse(
    text,
    (_key, value: unknown, context?: { source?: string }) =>
      typeof value === "number" &&
      !Number.isSafeInteger(value) &&
      Number.isInteger(value) &&
      context?.source
        ? context.source
        : value,
  ) as ZeebeRecord;
}

export type AkteStore = {
  /** All Akten that exist, as processInstanceKey → documentId. */
  scan(): Promise<Map<string, string>>;
  /** Creates an empty Akte for an instance; returns its document id. */
  create(processInstanceKey: string): Promise<string>;
  load(documentId: string): Promise<VerfahrensakteDocument>;
  /** Applies the actions in order; returns the reducer errors, if any. */
  execute(
    documentId: string,
    actions: VerfahrensakteAction[],
  ): Promise<string[]>;
};

export type IngestResult = {
  accepted: number;
  translated: number;
  ignored: number;
  rejected: number;
  lastPosition: string | null;
  documents: string[];
};

export type IngestOptions = {
  /** Only these processes get an Akte; empty = all. */
  bpmnProcessIds?: string[];
  log?: (message: string) => void;
};

export class Ingestor {
  private index: Map<string, string> | null = null;
  private readonly shadow = new Map<string, VerfahrensakteDocument>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly options: IngestOptions = {}) {}

  /**
   * Serialised: a batch starts after the previous one has finished. The store
   * carries the request's clients, so it is passed per call.
   */
  ingest(raw: string[], store: AkteStore): Promise<IngestResult> {
    const run = this.queue.then(() => this.run(raw, store));
    this.queue = run.catch(() => undefined);
    return run;
  }

  async documentFor(
    processInstanceKey: string,
    store: AkteStore,
  ): Promise<string | null> {
    const index = await this.loadIndex(store);
    return index.get(processInstanceKey) ?? null;
  }

  /** Forget cached state (e.g. after a reset of the reactor). */
  invalidate() {
    this.index = null;
    this.shadow.clear();
  }

  private async loadIndex(store: AkteStore) {
    this.index ??= await store.scan();
    return this.index;
  }

  private wanted(r: ZeebeRecord): boolean {
    const ids = this.options.bpmnProcessIds ?? [];
    if (ids.length === 0) return true;
    const id = bpmnProcessIdOf(r);
    return id !== null && ids.includes(id);
  }

  /**
   * A process start for a key whose Akte was opened at another time is a new
   * engine life (Camunda wiped and restarted: keys and positions start over).
   * An exporter replay of the same start has the identical timestamp.
   */
  private async isNewLife(pik: string, record: ZeebeRecord, store: AkteStore) {
    if (
      record.valueType !== "PROCESS_INSTANCE" ||
      record.intent !== "ELEMENT_ACTIVATING" ||
      record.value.bpmnElementType !== "PROCESS"
    )
      return false;
    const index = await this.loadIndex(store);
    const id = index.get(pik);
    if (!id) return false;
    const { doc } = await this.akte(pik, store);
    const opened = doc.state.global.eroeffnetAm;
    return (
      opened != null && opened !== new Date(record.timestamp).toISOString()
    );
  }

  private async akte(pik: string, store: AkteStore, fresh = false) {
    const index = await this.loadIndex(store);
    let id = fresh ? undefined : index.get(pik);
    if (!id) {
      id = await store.create(pik);
      index.set(pik, id);
      this.shadow.set(id, utils.createDocument());
      this.options.log?.(`Akte angelegt für Instanz ${pik}: ${id}`);
    }
    let doc = this.shadow.get(id);
    if (!doc) {
      doc = await store.load(id);
      this.shadow.set(id, doc);
    }
    return { id, doc };
  }

  private async run(raw: string[], store: AkteStore): Promise<IngestResult> {
    const result: IngestResult = {
      accepted: raw.length,
      translated: 0,
      ignored: 0,
      rejected: 0,
      lastPosition: null,
      documents: [],
    };
    // Per document, the actions in record order.
    const pending = new Map<string, VerfahrensakteAction[]>();
    let maxPosition: bigint | null = null;

    for (const text of raw) {
      let record: ZeebeRecord;
      try {
        record = parseRecord(text);
      } catch {
        result.ignored++;
        continue;
      }
      const position = BigInt(record.position ?? 0);
      if (maxPosition === null || position > maxPosition)
        maxPosition = position;

      const pik = processInstanceKeyOf(record);
      if (!pik || !this.wanted(record)) {
        result.ignored++;
        continue;
      }
      // Cheap check first: does this record mean anything at all?
      if (translate(record).length === 0) {
        result.ignored++;
        continue;
      }
      const fresh = await this.isNewLife(pik, record, store);
      if (fresh) await this.flush(pending, store, result);
      const { id, doc } = await this.akte(pik, store, fresh);
      const s = doc.state.global;
      const actions = translate(record, {
        variablen: s.variablen,
        entscheidungen: s.entscheidungen,
      });
      let next = doc;
      for (const a of actions) next = reducer(next, a);
      this.shadow.set(id, next);
      const list = pending.get(id) ?? [];
      list.push(...actions);
      pending.set(id, list);
      result.translated++;
    }

    await this.flush(pending, store, result);
    result.documents = [...new Set(result.documents)];
    result.lastPosition = maxPosition === null ? null : maxPosition.toString();
    return result;
  }

  /** Writes the pending actions, per document in record order, then clears them. */
  private async flush(
    pending: Map<string, VerfahrensakteAction[]>,
    store: AkteStore,
    result: IngestResult,
  ) {
    for (const [id, actions] of pending) {
      try {
        const errors = await store.execute(id, actions);
        result.rejected += errors.length;
        for (const e of errors) this.options.log?.(`Akte ${id}: ${e}`);
      } catch (err) {
        // Shadows of this batch may now be ahead of the reactor: reload all.
        this.invalidate();
        throw err;
      }
      result.documents.push(id);
    }
    pending.clear();
  }
}

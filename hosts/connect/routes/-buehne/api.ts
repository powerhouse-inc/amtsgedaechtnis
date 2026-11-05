/**
 * The Bühne's line to the switchboard: the amtsgedaechtnis-api subgraph.
 * Camunda is only reached through it (server-side), never from the browser.
 */
import type { VerfahrensakteState } from "document-models/verfahrensakte";
import { useEffect, useRef, useState } from "react";

export const DEFAULT_SWITCHBOARD = "http://localhost:7633";

export type CamundaSicht = {
  erreichbar: boolean;
  gefunden: boolean;
  fehler: string | null;
  operateUrl: string;
  instanz: {
    processInstanceKey: string;
    processDefinitionId: string;
    state: string;
    startDate: string | null;
    endDate: string | null;
  } | null;
  aufgaben: {
    userTaskKey: string;
    elementId: string;
    name: string | null;
    state: string;
    assignee: string | null;
    candidateGroups: string[];
  }[];
  elemente: {
    elementId: string;
    elementName: string | null;
    type: string;
    state: string;
  }[];
};

export type AkteSicht = {
  documentId: string;
  processInstanceKey: string | null;
  aktenzeichen: string | null;
  vorhaben: string | null;
  status: string;
  engineGeloescht: boolean;
  operationen: number;
  state: VerfahrensakteState;
};

type Outcome = {
  ok: boolean;
  message: string;
  processInstanceKey: string | null;
  dauerMs: number | null;
};

export class StageApi {
  constructor(readonly base: string) {}

  private async gql<T>(query: string, variables: Record<string, unknown> = {}) {
    const res = await fetch(`${this.base}/graphql/amtsgedaechtnis-api`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    const body = (await res.json()) as {
      data?: T;
      errors?: { message: string }[];
    };
    if (body.errors?.length)
      throw new Error(body.errors.map((e) => e.message).join("; "));
    if (!body.data) throw new Error(`Switchboard: HTTP ${res.status}`);
    return body.data;
  }

  async akten() {
    const d = await this.gql<{
      amtsgedaechtnisApi: { akten: Omit<AkteSicht, "state">[] };
    }>(
      `{ amtsgedaechtnisApi { akten { documentId processInstanceKey aktenzeichen vorhaben status engineGeloescht operationen } } }`,
    );
    return d.amtsgedaechtnisApi.akten;
  }

  async akte(processInstanceKey: string): Promise<AkteSicht | null> {
    const d = await this.gql<{
      amtsgedaechtnisApi: {
        akte: (Omit<AkteSicht, "state"> & { state: string }) | null;
      };
    }>(
      `query ($k: String!) { amtsgedaechtnisApi { akte(processInstanceKey: $k) {
        documentId processInstanceKey aktenzeichen vorhaben status engineGeloescht operationen state } } }`,
      { k: processInstanceKey },
    );
    const a = d.amtsgedaechtnisApi.akte;
    return a && { ...a, state: JSON.parse(a.state) as VerfahrensakteState };
  }

  async camunda(processInstanceKey: string): Promise<CamundaSicht> {
    const d = await this.gql<{ amtsgedaechtnisApi: { camunda: CamundaSicht } }>(
      `query ($k: String!) { amtsgedaechtnisApi { camunda(processInstanceKey: $k) {
        erreichbar gefunden fehler operateUrl
        instanz { processInstanceKey processDefinitionId state startDate endDate }
        aufgaben { userTaskKey elementId name state assignee candidateGroups }
        elemente { elementId elementName type state } } } }`,
      { k: processInstanceKey },
    );
    return d.amtsgedaechtnisApi.camunda;
  }

  private async outcome(
    field: string,
    query: string,
    vars: Record<string, unknown>,
  ) {
    const d = await this.gql<Record<string, Outcome>>(query, vars);
    const o = d[field];
    if (!o.ok) throw new Error(o.message);
    return o;
  }

  antragStellen(antrag: Record<string, unknown>) {
    return this.outcome(
      "amtsgedaechtnisApiAntragStellen",
      `mutation ($a: AmtsgedaechtnisApiAntragInput!) { amtsgedaechtnisApiAntragStellen(antrag: $a) { ok message processInstanceKey dauerMs } }`,
      { a: antrag },
    );
  }

  entscheiden(v: {
    userTaskKey: string;
    akteur: string;
    entscheidung: string;
    begruendung: string;
    ergebnis?: string;
  }) {
    return this.outcome(
      "amtsgedaechtnisApiEntscheiden",
      `mutation ($k: String!, $a: String!, $e: String!, $b: String, $r: String) {
        amtsgedaechtnisApiEntscheiden(userTaskKey: $k, akteur: $a, entscheidung: $e, begruendung: $b, ergebnis: $r) { ok message processInstanceKey dauerMs } }`,
      {
        k: v.userTaskKey,
        a: v.akteur,
        e: v.entscheidung,
        b: v.begruendung,
        r: v.ergebnis ?? null,
      },
    );
  }

  loeschen(processInstanceKey: string) {
    return this.outcome(
      "amtsgedaechtnisApiLoeschen",
      `mutation ($k: String!) { amtsgedaechtnisApiLoeschen(processInstanceKey: $k) { ok message processInstanceKey dauerMs } }`,
      { k: processInstanceKey },
    );
  }
}

/** Polls `load` every `ms` while `key` is set; restarts when `key` changes. */
export function usePoll<T>(
  key: string | null,
  load: () => Promise<T>,
  ms = 700,
) {
  const [result, setResult] = useState<{
    key: string;
    value: T | null;
    error: string | null;
  } | null>(null);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  useEffect(() => {
    if (!key) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const value = await loadRef.current();
        if (live) setResult({ key, value, error: null });
      } catch (err) {
        if (live)
          setResult((r) => ({
            key,
            value: r?.key === key ? r.value : null,
            error: err instanceof Error ? err.message : String(err),
          }));
      }
      if (live) timer = setTimeout(() => void tick(), ms);
    };
    void tick();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key, ms]);
  // a result for another key is stale
  const current = result && result.key === key ? result : null;
  return { value: current?.value ?? null, error: current?.error ?? null };
}

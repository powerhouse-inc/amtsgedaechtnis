/**
 * A small client for the Camunda 8 Orchestration Cluster REST API (v2):
 * only the calls the demo needs. Server-side only (Switchboard, scripts) —
 * the browser never talks to Camunda directly.
 */

export type CamundaConfig = {
  /** e.g. http://127.0.0.1:8080 (no trailing /v2) */
  baseUrl: string;
  username?: string;
  password?: string;
  fetch?: typeof fetch;
};

export class CamundaHttpError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    readonly body: string,
  ) {
    super(
      `Camunda ${path}: HTTP ${status}${body ? ` — ${body.slice(0, 300)}` : ""}`,
    );
  }
}

export type ProcessInstance = {
  processInstanceKey: string;
  processDefinitionId: string;
  processDefinitionVersion?: number;
  state: string;
  startDate?: string;
  endDate?: string | null;
  hasIncident?: boolean;
};

export type UserTask = {
  userTaskKey: string;
  name?: string | null;
  elementId: string;
  state: string;
  assignee?: string | null;
  candidateGroups?: string[];
  processInstanceKey: string;
  creationDate?: string;
  completionDate?: string | null;
};

export type ElementInstance = {
  elementInstanceKey: string;
  elementId: string;
  elementName?: string | null;
  type: string;
  state: string;
  startDate?: string;
  endDate?: string | null;
};

export type DeployFile = { name: string; content: string };

export function camundaConfigFromEnv(env = process.env): CamundaConfig {
  return {
    baseUrl: env.CAMUNDA_REST_URL ?? "http://127.0.0.1:8080",
    username: env.CAMUNDA_USERNAME ?? "demo",
    password: env.CAMUNDA_PASSWORD ?? "demo",
  };
}

export class CamundaClient {
  private readonly f: typeof fetch;
  constructor(private readonly config: CamundaConfig) {
    this.f = config.fetch ?? fetch;
  }

  private headers(extra: Record<string, string> = {}) {
    const h: Record<string, string> = { accept: "application/json", ...extra };
    if (this.config.username) {
      h.authorization = `Basic ${Buffer.from(`${this.config.username}:${this.config.password ?? ""}`).toString("base64")}`;
    }
    return h;
  }

  private async call<T>(
    method: string,
    path: string,
    body?: unknown,
    allow404 = false,
  ): Promise<T | null> {
    const res = await this.f(`${this.config.baseUrl}/v2${path}`, {
      method,
      headers: this.headers(
        body === undefined ? {} : { "content-type": "application/json" },
      ),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (allow404 && res.status === 404) return null;
    const text = await res.text();
    if (!res.ok) throw new CamundaHttpError(res.status, path, text);
    return (text ? JSON.parse(text) : {}) as T;
  }

  async topology(): Promise<unknown> {
    return this.call("GET", "/topology");
  }

  async deploy(files: DeployFile[]): Promise<unknown> {
    const form = new FormData();
    for (const file of files) {
      form.append(
        "resources",
        new Blob([file.content], { type: "application/xml" }),
        file.name,
      );
    }
    const res = await this.f(`${this.config.baseUrl}/v2/deployments`, {
      method: "POST",
      headers: this.headers(),
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    const text = await res.text();
    if (!res.ok) throw new CamundaHttpError(res.status, "/deployments", text);
    return JSON.parse(text);
  }

  async startInstance(
    processDefinitionId: string,
    variables: Record<string, unknown>,
  ): Promise<{ processInstanceKey: string }> {
    const r = await this.call<{ processInstanceKey: string | number }>(
      "POST",
      "/process-instances",
      { processDefinitionId, variables },
    );
    return { processInstanceKey: String(r!.processInstanceKey) };
  }

  /** null when Camunda does not know the instance (never existed, or deleted). */
  async getInstance(key: string): Promise<ProcessInstance | null> {
    const r = await this.call<ProcessInstance>(
      "GET",
      `/process-instances/${encodeURIComponent(key)}`,
      undefined,
      true,
    );
    return r && { ...r, processInstanceKey: String(r.processInstanceKey) };
  }

  async userTasks(processInstanceKey: string): Promise<UserTask[]> {
    const r = await this.call<{ items: UserTask[] }>(
      "POST",
      "/user-tasks/search",
      {
        filter: { processInstanceKey },
        sort: [{ field: "creationDate", order: "ASC" }],
      },
    );
    return (r?.items ?? []).map((t) => ({
      ...t,
      userTaskKey: String(t.userTaskKey),
      processInstanceKey: String(t.processInstanceKey),
    }));
  }

  async elementInstances(
    processInstanceKey: string,
  ): Promise<ElementInstance[]> {
    const r = await this.call<{ items: ElementInstance[] }>(
      "POST",
      "/element-instances/search",
      {
        filter: { processInstanceKey },
        sort: [{ field: "startDate", order: "ASC" }],
        page: { limit: 100 },
      },
    );
    return (r?.items ?? []).map((e) => ({
      ...e,
      elementInstanceKey: String(e.elementInstanceKey),
    }));
  }

  async assign(userTaskKey: string, assignee: string): Promise<void> {
    await this.call(
      "POST",
      `/user-tasks/${encodeURIComponent(userTaskKey)}/assignment`,
      {
        assignee,
        allowOverride: true,
      },
    );
  }

  async complete(
    userTaskKey: string,
    variables: Record<string, unknown>,
    action?: string,
  ): Promise<void> {
    await this.call(
      "POST",
      `/user-tasks/${encodeURIComponent(userTaskKey)}/completion`,
      {
        variables,
        ...(action ? { action } : {}),
      },
    );
  }

  /** Irreversible. Only completed or terminated instances can be deleted. */
  async deleteInstance(processInstanceKey: string): Promise<void> {
    await this.call(
      "POST",
      `/process-instances/${encodeURIComponent(processInstanceKey)}/deletion`,
      {},
    );
  }
}

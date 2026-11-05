/**
 * pnpm demo:up     — everything the Bühne needs, idempotent:
 *   1. exporter jar (built in a Maven container if missing)
 *   2. Switchboard + Connect (`ph-cli vetra`), only if nothing serves :7633 yet
 *   3. Camunda 8.10 (docker compose, exporter mounted), waits for health
 *   4. deploys baugenehmigung.bpmn + verfahrensart.dmn
 *   5. prints the Bühne URL
 * pnpm demo:reset  — Camunda forgets everything (compose down -v); the Akten
 *   in Powerhouse stay — which is the point. Stops a Vetra only if demo:up
 *   started it.
 */
import { execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  CAMUNDA_URL,
  camunda,
  errorText,
  processFiles,
  ROOT,
  SWITCHBOARD_URL,
  waitFor,
} from "./demo-lib.js";

const DEMO_DIR = join(ROOT, ".demo");
const PID_FILE = join(DEMO_DIR, "vetra.pid");
const JAR = join(ROOT, "exporter/target/amtsgedaechtnis-exporter.jar");
const COMPOSE_DIR = join(ROOT, "services/camunda");

const step = (m: string) => console.log(`▶ ${m}`);

function connectUrl(): string {
  try {
    const rt = JSON.parse(
      readFileSync(join(ROOT, ".ph/vetra-runtime.json"), "utf8"),
    ) as { connectUrl?: string };
    return (rt.connectUrl ?? "http://localhost:2633/").replace(/\/$/, "");
  } catch {
    return "http://localhost:2633";
  }
}

async function switchboardUp(): Promise<boolean> {
  try {
    const r = await fetch(`${SWITCHBOARD_URL}/graphql/amtsgedaechtnis-api`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: "{ amtsgedaechtnisApi { akten { documentId } } }",
      }),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

async function camundaHealthy(): Promise<boolean> {
  try {
    const r = await fetch("http://127.0.0.1:9600/actuator/health/status", {
      signal: AbortSignal.timeout(3000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

function compose(args: string[]) {
  execFileSync("docker", ["compose", ...args], {
    cwd: COMPOSE_DIR,
    stdio: ["ignore", "ignore", "inherit"],
  });
}

async function up() {
  execFileSync("docker", ["info"], { stdio: "ignore" });
  mkdirSync(join(DEMO_DIR, "logs"), { recursive: true });

  if (!existsSync(JAR)) {
    step("Exporter bauen (Maven im Container, ~1 min beim ersten Mal)");
    execFileSync("bash", [join(ROOT, "exporter/build.sh")], {
      stdio: "inherit",
    });
  } else step(`Exporter vorhanden: ${JAR}`);

  if (await switchboardUp()) {
    step(`Switchboard läuft bereits (${SWITCHBOARD_URL})`);
  } else {
    step("Switchboard + Connect starten (ph-cli vetra → .demo/logs/vetra.log)");
    const log = openSync(join(DEMO_DIR, "logs/vetra.log"), "a");
    const child = spawn(
      process.execPath,
      [
        join(ROOT, "node_modules/@powerhousedao/ph-cli/dist/cli.mjs"),
        "vetra",
        "--strictPort",
      ],
      { cwd: ROOT, detached: true, stdio: ["ignore", log, log] },
    );
    child.unref();
    writeFileSync(PID_FILE, String(child.pid));
    await waitFor("Switchboard", switchboardUp, 240_000, 2000);
  }

  if (await camundaHealthy()) step("Camunda läuft bereits");
  else {
    step("Camunda 8.10.8 starten (docker compose, Exporter eingebunden)");
    compose(["up", "-d"]);
    await waitFor("Camunda health", camundaHealthy, 240_000, 2000);
  }
  await waitFor(
    "Camunda REST",
    async () => {
      await camunda().topology();
      return true;
    },
    60_000,
    1000,
  );

  step("BPMN + DMN deployen");
  await camunda().deploy(processFiles());

  const connect = connectUrl();
  console.log(`
Bühne:     ${connect}/buehne
Operate:   ${CAMUNDA_URL}/operate   (demo / demo)
Tasklist:  ${CAMUNDA_URL}/tasklist  (demo / demo)
Akten:     ${connect}  → Drive „Amtsgedächtnis · Verfahrensakten (DEMO)“
Probe:     pnpm demo:e2e
Regieplan: docs/DEMO.md`);
}

async function reset() {
  try {
    compose(["down", "-v"]);
    step("Camunda gestoppt, alle Engine-Daten gelöscht (compose down -v)");
  } catch (err) {
    console.warn(`! docker compose down: ${errorText(err)}`);
  }
  if (existsSync(PID_FILE)) {
    const pid = Number(readFileSync(PID_FILE, "utf8"));
    try {
      process.kill(-pid, "SIGTERM");
      step(`Vetra (pid ${pid}) gestoppt`);
    } catch {
      step(`Vetra (pid ${pid}) lief nicht mehr`);
    }
    rmSync(PID_FILE, { force: true });
  }
  console.log(
    "Die Verfahrensakten in Powerhouse bleiben bestehen — die Engine hat vergessen, die Akte nicht.",
  );
}

const cmd = process.argv[2];
(cmd === "reset"
  ? reset()
  : cmd === "up"
    ? up()
    : Promise.reject(new Error("usage: demo.ts up|reset"))
).catch((err) => {
  console.error(`✗ ${errorText(err)}`);
  process.exit(1);
});

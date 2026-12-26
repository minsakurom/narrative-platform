#!/usr/bin/env node
/**
 * Smoke test for the built Narrative Platform server.
 *
 * Spawns apps/server/dist/index.js on a free loopback port, waits for /health,
 * validates /health and /api/v1/system/info against the shared contracts and
 * exits non-zero when anything fails. Run after `pnpm build`.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const serverEntry = fileURLToPath(new URL("../apps/server/dist/index.js", import.meta.url));

if (!existsSync(serverEntry)) {
  console.error(
    `Built server not found at ${serverEntry}. Run "pnpm build" (or "pnpm --filter @narrative/server build") first.`,
  );
  process.exit(1);
}

const { healthResponseSchema, systemInfoResponseSchema } = await import(
  new URL("../packages/contracts/dist/index.js", import.meta.url).href
);

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address !== null ? address.port : null;
      probe.close((closeError) => {
        if (closeError) reject(closeError);
        else if (port === null) reject(new Error("Could not determine a free port"));
        else resolve(port);
      });
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth(baseUrl, child, output, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `Server exited early with code ${child.exitCode}.\nCaptured output:\n${output.join("")}`,
      );
    }
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) return;
      lastError = new Error(`Health endpoint returned HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await sleep(200);
  }
  throw new Error(
    `Server did not become healthy within ${timeoutMs} ms: ${lastError instanceof Error ? lastError.message : String(lastError)}\nCaptured output:\n${output.join("")}`,
  );
}

async function stopChild(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise((resolve) => {
    const forceKillTimer = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGKILL");
      }
    }, 5_000);
    forceKillTimer.unref();
    child.once("close", () => {
      clearTimeout(forceKillTimer);
      resolve();
    });
    child.kill();
  });
}

const port = await getFreePort();
const baseUrl = `http://127.0.0.1:${port}`;
const output = [];

const child = spawn(process.execPath, [serverEntry], {
  cwd: rootDir,
  env: {
    ...process.env,
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: String(port),
    LOG_LEVEL: "silent",
    CORS_ORIGINS: "",
    SQLITE_PATH: ":memory:",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
child.stdout.setEncoding("utf8");
child.stderr.setEncoding("utf8");
child.stdout.on("data", (chunk) => output.push(`[stdout] ${chunk}`));
child.stderr.on("data", (chunk) => output.push(`[stderr] ${chunk}`));

let exitCode = 0;
try {
  await waitForHealth(baseUrl, child, output);

  const healthResponse = await fetch(`${baseUrl}/health`);
  if (!healthResponse.ok) throw new Error(`GET /health returned HTTP ${healthResponse.status}`);
  const requestId = healthResponse.headers.get("x-request-id");
  if (!requestId) throw new Error("GET /health did not return an x-request-id header");
  const health = healthResponseSchema.parse(await healthResponse.json());
  if (health.status !== "ok" || health.application !== "narrative-platform") {
    throw new Error(`Unexpected health payload: ${JSON.stringify(health)}`);
  }

  const infoResponse = await fetch(`${baseUrl}/api/v1/system/info`);
  if (!infoResponse.ok) {
    throw new Error(`GET /api/v1/system/info returned HTTP ${infoResponse.status}`);
  }
  const info = systemInfoResponseSchema.parse(await infoResponse.json());
  if (info.application !== "narrative-platform" || info.environment !== "test") {
    throw new Error(`Unexpected system info payload: ${JSON.stringify(info)}`);
  }
  if (info.capabilities.length === 0) {
    throw new Error("System info did not include any capabilities");
  }

  const notFoundResponse = await fetch(`${baseUrl}/api/v1/unknown-route`);
  if (notFoundResponse.status !== 404) {
    throw new Error(`Unknown route returned HTTP ${notFoundResponse.status}, expected 404`);
  }
  const notFoundBody = await notFoundResponse.json();
  if (
    notFoundBody?.error?.code !== "NOT_FOUND" ||
    typeof notFoundBody?.error?.requestId !== "string"
  ) {
    throw new Error(`Unexpected 404 payload: ${JSON.stringify(notFoundBody)}`);
  }

  console.log(
    `Server smoke test passed on ${baseUrl} (version ${health.version}, runtime ${info.runtimeVersion})`,
  );
} catch (error) {
  exitCode = 1;
  console.error("Server smoke test failed:");
  console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  if (output.length > 0) {
    console.error("Server output:");
    console.error(output.join("").trimEnd());
  }
} finally {
  await stopChild(child);
}
process.exitCode = exitCode;

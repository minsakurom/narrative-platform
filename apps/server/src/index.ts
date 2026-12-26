import { buildApp } from "./app.js";
import { loadServerConfig } from "./config.js";

function loadDotEnvIfPresent(): void {
  try {
    process.loadEnvFile();
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return;
    }
    throw error;
  }
}

async function main(): Promise<void> {
  loadDotEnvIfPresent();
  const config = loadServerConfig(process.env);
  const app = await buildApp({ config });

  let shuttingDown = false;
  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, "Shutting down Narrative Platform server");

    const forceExitTimer = setTimeout(() => {
      app.log.error("Graceful shutdown timed out after 10s; forcing exit");
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    try {
      await app.close();
      process.exitCode = 0;
    } catch (error) {
      app.log.error({ err: error }, "Error while closing server");
      process.exitCode = 1;
    } finally {
      clearTimeout(forceExitTimer);
    }
  };

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  try {
    const address = await app.listen({ host: config.host, port: config.port });
    app.log.info({ address, environment: config.nodeEnv }, "Narrative Platform server started");
  } catch (error) {
    app.log.error({ err: error }, "Failed to start server");
    process.exitCode = 1;
    await app.close().catch((closeError: unknown) => {
      app.log.error({ err: closeError }, "Failed to close server after startup error");
    });
  }
}

main().catch((error: unknown) => {
  console.error("Fatal startup error:", error);
  process.exitCode = 1;
});

import { defineConfig, devices } from "@playwright/test";

const serverEnv: Record<string, string> = {};
for (const [key, value] of Object.entries(process.env)) {
  if (value !== undefined) serverEnv[key] = value;
}
serverEnv.NODE_ENV = "production";
serverEnv.HOST = "127.0.0.1";
serverEnv.PORT = "3100";
serverEnv.LOG_LEVEL = "silent";
serverEnv.CORS_ORIGINS = "http://127.0.0.1:4173";
serverEnv.SQLITE_PATH = ":memory:";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    // The product defaults to Spanish; the pre-2.1 Playwright suite asserts
    // English chrome first and switches language explicitly in PF-004. Seed the
    // stored language preference to English for the test browser only.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:4173",
          localStorage: [
            {
              name: "narrative.vis001.preferences.v1",
              value: JSON.stringify({ appearance: { language: "en" } }),
            },
          ],
        },
      ],
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node ../server/dist/index.js",
      url: "http://127.0.0.1:3100/health",
      reuseExistingServer: false,
      timeout: 30_000,
      env: serverEnv,
    },
    {
      command:
        "node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});

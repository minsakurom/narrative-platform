import { describe, expect, it } from "vitest";
import { DEFAULT_REQUEST_TIMEOUT_MS } from "@narrative/contracts";
import { resolveWebConfig } from "../src/config";

describe("resolveWebConfig", () => {
  it("uses an explicitly configured backend URL", () => {
    const config = resolveWebConfig(
      { VITE_API_BASE_URL: "https://api.example.com/" },
      "https://app.example.com",
    );
    expect(config.apiBaseUrl).toBe("https://api.example.com/");
    expect(config.timeoutMs).toBe(DEFAULT_REQUEST_TIMEOUT_MS);
  });

  it("falls back to the browser origin so the app can be served same-origin", () => {
    const config = resolveWebConfig({}, "https://narrative.example.com");
    expect(config.apiBaseUrl).toBe("https://narrative.example.com");
  });

  it("treats blank environment values as unset", () => {
    const config = resolveWebConfig(
      { VITE_API_BASE_URL: "   ", VITE_API_TIMEOUT_MS: "  " },
      "http://localhost:4173",
    );
    expect(config.apiBaseUrl).toBe("http://localhost:4173");
    expect(config.timeoutMs).toBe(DEFAULT_REQUEST_TIMEOUT_MS);
  });

  it("parses an explicit request timeout", () => {
    const config = resolveWebConfig(
      { VITE_API_BASE_URL: "https://api.example.com", VITE_API_TIMEOUT_MS: "2500" },
      "https://app.example.com",
    );
    expect(config.timeoutMs).toBe(2500);
  });

  it.each([
    ["invalid URL", { VITE_API_BASE_URL: "not-a-url" }, "https://app.example.com"],
    ["non-http protocol", { VITE_API_BASE_URL: "ftp://example.com" }, "https://app.example.com"],
    ["non-numeric timeout", { VITE_API_TIMEOUT_MS: "soon" }, "https://app.example.com"],
    ["too-small timeout", { VITE_API_TIMEOUT_MS: "10" }, "https://app.example.com"],
    ["invalid fallback origin", {}, "null"],
  ])("rejects invalid configuration (%s)", (_caseName, env, origin) => {
    expect(() => resolveWebConfig(env, origin)).toThrow(/Invalid web configuration/);
  });
});

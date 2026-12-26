import { describe, expect, it } from "vitest";
import { DEFAULT_REQUEST_TIMEOUT_MS } from "@narrative/contracts";
import {
  DEFAULT_MOBILE_API_PORT,
  extractExpoHost,
  resolveMobileConfig,
} from "../src/config/resolve-config";

describe("extractExpoHost", () => {
  it("extracts hosts from host:port and URL-style values", () => {
    expect(extractExpoHost("192.168.1.20:8081")).toBe("192.168.1.20");
    expect(extractExpoHost("exp://192.168.1.20:8081")).toBe("192.168.1.20");
    expect(extractExpoHost("http://192.168.1.20:8081/path")).toBe("192.168.1.20");
    expect(extractExpoHost("[::1]:8081")).toBe("::1");
  });

  it("returns null for empty or missing values", () => {
    expect(extractExpoHost(null)).toBeNull();
    expect(extractExpoHost(undefined)).toBeNull();
    expect(extractExpoHost("   ")).toBeNull();
  });
});

describe("resolveMobileConfig", () => {
  it("prefers an explicit EXPO_PUBLIC_API_BASE_URL", () => {
    const config = resolveMobileConfig({
      env: { apiBaseUrl: "https://api.narrative.example", timeoutMs: "4500" },
      platform: "android",
      hostUri: "192.168.1.20:8081",
    });
    expect(config).toEqual({ apiBaseUrl: "https://api.narrative.example", timeoutMs: 4500 });
  });

  it("uses the Android emulator loopback alias by default", () => {
    const config = resolveMobileConfig({ env: {}, platform: "android", hostUri: null });
    expect(config.apiBaseUrl).toBe(`http://10.0.2.2:${DEFAULT_MOBILE_API_PORT}`);
    expect(config.timeoutMs).toBe(DEFAULT_REQUEST_TIMEOUT_MS);
  });

  it("uses loopback for iOS simulators by default", () => {
    const config = resolveMobileConfig({ env: {}, platform: "ios", hostUri: null });
    expect(config.apiBaseUrl).toBe(`http://127.0.0.1:${DEFAULT_MOBILE_API_PORT}`);
  });

  it("derives the backend host from the Expo dev-server host for physical devices", () => {
    const config = resolveMobileConfig({
      env: {},
      platform: "android",
      hostUri: "192.168.1.20:8081",
    });
    expect(config.apiBaseUrl).toBe(`http://192.168.1.20:${DEFAULT_MOBILE_API_PORT}`);
  });

  it("falls back to platform defaults when Expo reports localhost", () => {
    expect(
      resolveMobileConfig({ env: {}, platform: "android", hostUri: "localhost:8081" }).apiBaseUrl,
    ).toBe(`http://10.0.2.2:${DEFAULT_MOBILE_API_PORT}`);
    expect(
      resolveMobileConfig({ env: {}, platform: "ios", hostUri: "127.0.0.1:8081" }).apiBaseUrl,
    ).toBe(`http://127.0.0.1:${DEFAULT_MOBILE_API_PORT}`);
  });

  it("uses the web origin when running on web", () => {
    const config = resolveMobileConfig({
      env: {},
      platform: "web",
      hostUri: null,
      webOrigin: "https://mobile.narrative.example",
    });
    expect(config.apiBaseUrl).toBe("https://mobile.narrative.example");
  });

  it("validates explicit configuration and reports the offending field", () => {
    expect(() =>
      resolveMobileConfig({
        env: { apiBaseUrl: "not-a-url" },
        platform: "ios",
      }),
    ).toThrow(/Invalid mobile configuration: apiBaseUrl/);

    expect(() =>
      resolveMobileConfig({
        env: { timeoutMs: "later" },
        platform: "ios",
      }),
    ).toThrow(/Invalid mobile configuration: timeoutMs/);
  });
});

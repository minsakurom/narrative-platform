import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { API_ROUTES, APPLICATION_NAME } from "@narrative/contracts";
import {
  ApiClientError,
  createNarrativeApiClient,
  getApiErrorResponse,
  joinApiUrl,
  normalizeBaseUrl,
} from "../src/index.js";

type RequestHandler = (request: IncomingMessage, response: ServerResponse) => void;

const openServers: Server[] = [];

async function startServer(handler: RequestHandler): Promise<{ server: Server; baseUrl: string }> {
  const server = createServer(handler);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  openServers.push(server);
  const address = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${address.port}` };
}

async function stopServer(server: Server): Promise<void> {
  const index = openServers.indexOf(server);
  if (index >= 0) openServers.splice(index, 1);
  if (!server.listening) return;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

async function expectApiClientError(promise: Promise<unknown>): Promise<ApiClientError> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(ApiClientError);
  return caught as ApiClientError;
}

afterEach(async () => {
  await Promise.all(openServers.splice(0).map((server) => stopServer(server)));
});

describe("URL helpers", () => {
  it("normalizes trailing slashes", () => {
    expect(normalizeBaseUrl("  https://api.example.com/v1/// ")).toBe("https://api.example.com/v1");
  });

  it("joins base URLs and paths with or without leading slashes", () => {
    expect(joinApiUrl("https://api.example.com/", "/health")).toBe(
      "https://api.example.com/health",
    );
    expect(joinApiUrl("https://api.example.com/v1", "system/info")).toBe(
      "https://api.example.com/v1/system/info",
    );
  });
});

describe("NarrativeApiClient", () => {
  it("validates and returns health and system information from a real HTTP server", async () => {
    const health = {
      status: "ok",
      application: APPLICATION_NAME,
      version: "0.1.0",
      timestamp: "2026-12-24T10:15:30.000Z",
    };
    const systemInfo = {
      application: APPLICATION_NAME,
      version: "0.1.0",
      runtimeVersion: "v24.14.0",
      environment: "test",
      capabilities: [
        {
          id: "api.rest",
          name: "Versioned REST API",
          status: "available",
          description: "HTTP JSON endpoints under /api/v1.",
        },
      ],
    };
    const { baseUrl } = await startServer((request, response) => {
      if (request.url === API_ROUTES.health) {
        sendJson(response, 200, health);
        return;
      }
      if (request.url === API_ROUTES.systemInfo) {
        sendJson(response, 200, systemInfo);
        return;
      }
      sendJson(response, 404, {
        error: { code: "NOT_FOUND", message: "Route not found", requestId: "server-req" },
      });
    });

    const client = createNarrativeApiClient({ apiBaseUrl: `${baseUrl}///` });
    await expect(client.getHealth()).resolves.toEqual(health);
    await expect(client.getSystemInfo()).resolves.toEqual(systemInfo);
    expect(client.config.apiBaseUrl).toBe(baseUrl);
  });

  it("invokes fetch as a standalone function instead of binding the client as this", async () => {
    const observedThis: unknown[] = [];
    const fetchFn = function (
      this: unknown,
      _input: string | URL | Request,
      init?: RequestInit,
    ): Promise<Response> {
      observedThis.push(this);
      expect(init?.method).toBe("GET");
      return Promise.resolve(
        new Response(
          JSON.stringify({
            status: "ok",
            application: APPLICATION_NAME,
            version: "0.1.0",
            timestamp: "2026-12-24T10:15:30.000Z",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    };
    const client = createNarrativeApiClient({ apiBaseUrl: "https://api.example.com" }, { fetchFn });

    await expect(client.getHealth()).resolves.toMatchObject({ status: "ok" });
    expect(observedThis).toEqual([undefined]);
  });

  it("exposes standard API errors with status, code, requestId and original error", async () => {
    const apiError = {
      code: "NOT_FOUND",
      message: "Route not found",
      requestId: "req-42",
      details: { path: "/missing" },
    };
    const { baseUrl } = await startServer((_request, response) => {
      sendJson(response, 404, { error: apiError });
    });
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl });

    const error = await expectApiClientError(client.getHealth());
    expect(error.kind).toBe("http");
    expect(error.status).toBe(404);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe("Route not found");
    expect(error.apiError).toEqual(apiError);
    expect(getApiErrorResponse(error)).toEqual({ error: apiError });
  });

  it("falls back to a generic HTTP error when the error body is not a contract error", async () => {
    const { baseUrl } = await startServer((_request, response) => {
      response.writeHead(503, { "content-type": "text/plain" });
      response.end("upstream unavailable");
    });
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl });

    const error = await expectApiClientError(client.getSystemInfo());
    expect(error.kind).toBe("http");
    expect(error.status).toBe(503);
    expect(error.apiError).toBeUndefined();
    expect(getApiErrorResponse(error)).toBeNull();
    expect(error.message).toBe("Request failed with HTTP 503");
  });

  it("rejects responses that violate the shared contract", async () => {
    const { baseUrl } = await startServer((_request, response) => {
      sendJson(response, 200, { status: "degraded", application: APPLICATION_NAME });
    });
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl });

    const error = await expectApiClientError(client.getHealth());
    expect(error.kind).toBe("contract");
    expect(error.status).toBe(200);
    expect(Array.isArray(error.details)).toBe(true);
  });

  it("rejects non-JSON and empty successful responses as contract errors", async () => {
    const { baseUrl } = await startServer((request, response) => {
      if (request.url === API_ROUTES.health) {
        response.writeHead(200, { "content-type": "text/plain" });
        response.end("<html>not json</html>");
        return;
      }
      response.writeHead(200);
      response.end();
    });
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl });

    const invalidJson = await expectApiClientError(client.getHealth());
    expect(invalidJson.kind).toBe("contract");

    const emptyBody = await expectApiClientError(client.getSystemInfo());
    expect(emptyBody.kind).toBe("contract");
    expect(emptyBody.message).toMatch(/empty response body/i);
  });

  it("times out requests that exceed the configured timeout", async () => {
    const { baseUrl } = await startServer(() => {
      // Intentionally never respond; the client must abort and reject.
    });
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl, timeoutMs: 100 });

    const error = await expectApiClientError(client.getHealth());
    expect(error.kind).toBe("timeout");
    expect(error.message).toContain("100 ms");
  });

  it("reports network failures when the server is unreachable", async () => {
    const { server, baseUrl } = await startServer((_request, response) => {
      sendJson(response, 200, {});
    });
    await stopServer(server);
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl, timeoutMs: 5_000 });

    const error = await expectApiClientError(client.getHealth());
    expect(error.kind).toBe("network");
  });

  it("supports caller cancellation through AbortSignal", async () => {
    const { baseUrl } = await startServer(() => {
      // Never respond.
    });
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.getHealth({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);

    const error = await expectApiClientError(pending);
    expect(error.kind).toBe("aborted");
  });

  it("rejects invalid configuration with a config error", () => {
    expect(() => createNarrativeApiClient({ apiBaseUrl: "not a url" })).toThrow(ApiClientError);
    try {
      createNarrativeApiClient({ apiBaseUrl: "/relative" });
      expect.unreachable("expected configuration to be rejected");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiClientError);
      expect((error as ApiClientError).kind).toBe("config");
    }
  });
});

const id = (value: number): string =>
  `00000000-0000-4000-8000-${value.toString().padStart(12, "0")}`;

interface CapturedRequest {
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
}

describe("NarrativeApiClient narrative endpoints", () => {
  it("lists universes and worlds with validated pagination and query parameters", async () => {
    const universe = {
      id: id(1),
      name: "The Long Quiet",
      description: "",
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      modifiedAt: "2026-01-01T00:00:00.000Z",
      archivedAt: null,
      version: 1,
    };
    const world = {
      id: id(2),
      universeId: id(1),
      name: "Harbour",
      description: "A city on the tide line.",
      canonVersion: 1,
      worldConfiguration: {},
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      modifiedAt: "2026-01-01T00:00:00.000Z",
      archivedAt: null,
      version: 1,
    };
    const records: CapturedRequest[] = [];
    const { baseUrl } = await startServer((request, response) => {
      records.push({ method: request.method ?? "", url: request.url ?? "", body: undefined });
      if (request.url?.startsWith(API_ROUTES.universes)) {
        sendJson(response, 200, {
          items: [universe],
          total: 1,
          limit: 10,
          offset: 0,
          hasMore: false,
        });
        return;
      }
      if (request.url?.startsWith(API_ROUTES.worlds)) {
        sendJson(response, 200, { items: [world], total: 1, limit: 5, offset: 2, hasMore: true });
        return;
      }
      sendJson(response, 404, { error: { code: "NOT_FOUND", message: "missing", requestId: "r" } });
    });
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl });

    const universes = await client.listUniverses({ limit: 10 });
    expect(universes.items[0]?.name).toBe("The Long Quiet");
    expect(universes.total).toBe(1);

    const worlds = await client.listWorlds({ limit: 5, offset: 2, universeId: id(1) });
    expect(worlds.items[0]?.universeId).toBe(id(1));
    expect(worlds.hasMore).toBe(true);

    expect(records[0]?.url).toBe(`${API_ROUTES.universes}?limit=10`);
    expect(records[1]?.url).toBe(`${API_ROUTES.worlds}?limit=5&offset=2&universeId=${id(1)}`);
  });

  it("creates records with POST bodies for every narrative resource", async () => {
    const character = {
      id: id(10),
      worldId: id(2),
      name: "Mara",
      description: "",
      personality: {
        traits: [],
        values: [],
        motivations: [],
        fears: [],
        temperament: null,
        custom: {},
      },
      attributes: {},
      currentState: { status: "present", locationId: null, conditions: [], custom: {} },
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      modifiedAt: "2026-01-01T00:00:00.000Z",
      archivedAt: null,
      version: 1,
    };
    const location = {
      id: id(11),
      worldId: id(2),
      name: "North Quay",
      description: "",
      locationType: "region",
      parentId: null,
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      modifiedAt: "2026-01-01T00:00:00.000Z",
      archivedAt: null,
      version: 1,
    };
    const relationship = {
      id: id(12),
      worldId: id(2),
      sourceEntityType: "character",
      sourceEntityId: id(10),
      targetEntityType: "character",
      targetEntityId: id(13),
      relationshipType: "ally",
      directed: true,
      attributes: {},
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      modifiedAt: "2026-01-01T00:00:00.000Z",
      archivedAt: null,
      version: 1,
    };
    const story = {
      id: id(14),
      worldId: id(2),
      name: "Tidewatch",
      description: "",
      status: "draft",
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      modifiedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    };
    const session = {
      id: id(15),
      storyId: id(14),
      worldId: id(2),
      status: "Created",
      config: {},
      currentState: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      startedAt: null,
      modifiedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    };
    const world = {
      id: id(2),
      universeId: id(1),
      name: "Harbour",
      description: "",
      canonVersion: 1,
      worldConfiguration: {},
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      modifiedAt: "2026-01-01T00:00:00.000Z",
      archivedAt: null,
      version: 1,
    };
    const universe = {
      id: id(1),
      name: "The Long Quiet",
      description: "",
      metadata: {},
      createdAt: "2026-01-01T00:00:00.000Z",
      modifiedAt: "2026-01-01T00:00:00.000Z",
      archivedAt: null,
      version: 1,
    };
    const requests: CapturedRequest[] = [];
    const dynamicServer = await startServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        const raw = Buffer.concat(chunks).toString("utf8");
        const body = raw.length > 0 ? (JSON.parse(raw) as unknown) : undefined;
        requests.push({ method: request.method ?? "", url: request.url ?? "", body });
        const map: Record<string, unknown> = {
          [API_ROUTES.universes]: universe,
          [API_ROUTES.worlds]: world,
          [API_ROUTES.characters]: character,
          [API_ROUTES.locations]: location,
          [API_ROUTES.relationships]: relationship,
          [API_ROUTES.stories]: story,
          [API_ROUTES.sessions]: session,
        };
        sendJson(response, 201, map[request.url ?? ""] ?? {});
      });
    });
    const client = createNarrativeApiClient({ apiBaseUrl: dynamicServer.baseUrl });

    await expect(client.createUniverse({ name: "The Long Quiet" })).resolves.toMatchObject({
      id: id(1),
    });
    await expect(client.createWorld({ universeId: id(1), name: "Harbour" })).resolves.toMatchObject(
      { id: id(2) },
    );
    await expect(client.createCharacter({ worldId: id(2), name: "Mara" })).resolves.toMatchObject({
      id: id(10),
    });
    await expect(
      client.createLocation({ worldId: id(2), name: "North Quay", locationType: "region" }),
    ).resolves.toMatchObject({ id: id(11) });
    await expect(
      client.createRelationship({
        worldId: id(2),
        relationshipType: "ally",
        sourceEntityId: id(10),
        targetEntityId: id(13),
      }),
    ).resolves.toMatchObject({ id: id(12) });
    await expect(client.createStory({ worldId: id(2), name: "Tidewatch" })).resolves.toMatchObject({
      id: id(14),
    });
    await expect(client.createSession({ storyId: id(14), worldId: id(2) })).resolves.toMatchObject({
      id: id(15),
    });

    expect(requests).toEqual([
      {
        method: "POST",
        url: API_ROUTES.universes,
        body: { name: "The Long Quiet" },
      },
      { method: "POST", url: API_ROUTES.worlds, body: { universeId: id(1), name: "Harbour" } },
      { method: "POST", url: API_ROUTES.characters, body: { worldId: id(2), name: "Mara" } },
      {
        method: "POST",
        url: API_ROUTES.locations,
        body: { worldId: id(2), name: "North Quay", locationType: "region" },
      },
      {
        method: "POST",
        url: API_ROUTES.relationships,
        body: {
          worldId: id(2),
          relationshipType: "ally",
          sourceEntityId: id(10),
          targetEntityId: id(13),
        },
      },
      { method: "POST", url: API_ROUTES.stories, body: { worldId: id(2), name: "Tidewatch" } },
      { method: "POST", url: API_ROUTES.sessions, body: { storyId: id(14), worldId: id(2) } },
    ]);
  });

  it("routes session lifecycle, interaction and recovery calls to the runtime endpoints", async () => {
    const requests: CapturedRequest[] = [];
    const { baseUrl } = await startServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        const raw = Buffer.concat(chunks).toString("utf8");
        requests.push({
          method: request.method ?? "",
          url: request.url ?? "",
          body: raw.length > 0 ? (JSON.parse(raw) as unknown) : undefined,
        });
        sendJson(response, 200, {});
      });
    });
    const client = createNarrativeApiClient({ apiBaseUrl: baseUrl });

    await expect(
      client.executeSessionLifecycle(id(15), "start", { expectedVersion: 1 }),
    ).rejects.toMatchObject({ kind: "contract" });
    await expect(
      client.executeSessionInteraction(id(15), { type: "move", payload: { to: "quay" } }),
    ).rejects.toMatchObject({ kind: "contract" });
    await expect(client.recoverSession(id(15))).rejects.toMatchObject({ kind: "contract" });

    expect(requests).toEqual([
      {
        method: "POST",
        url: `/api/v1/sessions/${id(15)}/start`,
        body: { expectedVersion: 1 },
      },
      {
        method: "POST",
        url: `/api/v1/sessions/${id(15)}/interactions`,
        body: { type: "move", payload: { to: "quay" } },
      },
      { method: "GET", url: `/api/v1/sessions/${id(15)}/recovery`, body: undefined },
    ]);
  });
});

import { expect, test, type APIRequestContext, type Route } from "@playwright/test";
import { API_BASE, seedWorld } from "./helpers";

function errorBody(code: string, message: string, requestId: string): string {
  return JSON.stringify({ error: { code, message, requestId } });
}

test.describe("VIS-001 honest API states, retries and rejections", () => {
  test("distinguishes loading, success and data failure and recovers through Retry", async ({
    page,
  }) => {
    // 1. Loading state stays visible until the API resolves.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const workspacePattern = /\/api\/v1\/(worlds|universes)/;
    const gateHandler = async (route: Route) => {
      await gate;
      await route.continue();
    };
    await page.route(workspacePattern, gateHandler);
    await page.goto("/");
    await expect(page.getByTestId("home-view")).toBeVisible();
    await expect(page.getByText("Loading worlds…")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Loading worlds…" })).toBeVisible();
    release();
    await expect(page.locator(".loading-state")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Recent worlds", exact: true })).toBeVisible();
    await page.unroute(workspacePattern, gateHandler);

    // 2. A real HTTP error surfaces message + request ID and keeps the rest of the shell honest.
    const failHandler = async (route: Route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: errorBody("INTERNAL_ERROR", "Simulated outage for verification", "req-vis001-500"),
      });
    };
    await page.route(workspacePattern, failHandler);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Workspace data unavailable" })).toBeVisible();
    await expect(page.getByText("Simulated outage for verification")).toBeVisible();
    await expect(page.getByText("req-vis001-500")).toBeVisible();
    // Health checks still succeed: data failure is not reported as a connection failure.
    await expect(page.getByTestId("connection-status")).toHaveText("Connected");
    await expect(page.getByRole("heading", { name: "Recent worlds", exact: true })).toBeVisible();

    // No fake success: the sections show no fabricated worlds while the resource is in error.
    await expect(page.getByRole("heading", { name: "No worlds yet" })).toHaveCount(0);

    await page.unroute(workspacePattern, failHandler);
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Workspace data unavailable" })).toHaveCount(0);
    await expect(page.locator(".loading-state")).toHaveCount(0);

    // 3. Home feed failures are isolated per resource and each can recover on its own.
    const seed = await seedWorld(page.request, "ApiStates");
    expect(seed.world.id.length).toBeGreaterThan(0);
    const feedPattern = /\/api\/v1\/(events|sessions)/;
    const feedFailure = async (route: Route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: errorBody("SERVICE_UNAVAILABLE", "Simulated feed outage", "req-vis001-503"),
      });
    };
    await page.route(feedPattern, feedFailure);
    await page.reload();
    const activitySection = page.locator(".page-section", {
      has: page.getByRole("heading", { name: "Relevant activity", exact: true }),
    });
    const sessionsSection = page.locator(".page-section", {
      has: page.getByRole("heading", { name: "Recent sessions", exact: true }),
    });
    await expect(
      activitySection.getByRole("heading", { name: "Activity unavailable" }),
    ).toBeVisible();
    await expect(
      sessionsSection.getByRole("heading", { name: "Sessions unavailable" }),
    ).toBeVisible();
    await expect(page.getByTestId("connection-status")).toHaveText("Connected");

    await page.unroute(feedPattern, feedFailure);
    await activitySection.getByRole("button", { name: "Retry", exact: true }).click();
    await expect(
      activitySection.getByRole("heading", { name: "Activity unavailable" }),
    ).toHaveCount(0);
    await expect(
      activitySection.getByRole("button", { name: "Refresh", exact: true }),
    ).toBeVisible();
    await sessionsSection.getByRole("button", { name: "Retry", exact: true }).click();
    await expect(
      sessionsSection.getByRole("heading", { name: "Sessions unavailable" }),
    ).toHaveCount(0);
    await expect(
      sessionsSection.getByRole("button", { name: "Refresh", exact: true }),
    ).toBeVisible();
  });

  test("connection failure reports unavailable status and recovers via Retry connection", async ({
    page,
  }) => {
    const healthPattern = "**/health";
    const healthFailure = async (route: Route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: errorBody("SERVICE_UNAVAILABLE", "Simulated health outage", "req-health-1"),
      });
    };
    await page.route(healthPattern, healthFailure);
    await page.goto("/");
    await expect(page.getByTestId("connection-status")).toHaveText("Unavailable");
    const panel = page.getByTestId("connection-error");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("Backend connection failed");
    await expect(panel).toContainText("Simulated health outage");
    await expect(panel).toContainText("req-health-1");
    await expect(page.getByText("Unavailable until connected")).toBeVisible();

    await page.unroute(healthPattern, healthFailure);
    await page.getByRole("button", { name: "Retry connection" }).click();
    await expect(page.getByTestId("connection-status")).toHaveText("Connected");
    await expect(panel).toHaveCount(0);
    await expect(page.getByTestId("health-version")).toHaveText(/^\d+\.\d+\.\d+$/);
  });

  test("a rejected stale write keeps the dialog open with no success toast or stored record", async ({
    page,
    request,
  }) => {
    const attemptedName = `Stale universe ${Date.now()}`;
    const createPattern = /\/api\/v1\/universes$/;
    let intercepted = 0;
    const conflictHandler = async (route: Route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      intercepted += 1;
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: errorBody("CONFLICT", "Stale write rejected: expected version 1", "req-vis001-409"),
      });
    };

    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-worlds")).toBeVisible();
    await page.route(createPattern, conflictHandler);

    await page.getByRole("button", { name: "New universe" }).click();
    const dialog = page.getByRole("dialog", { name: "New universe" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Name").fill(attemptedName);
    await dialog.getByRole("button", { name: "Create universe" }).click();

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Operation failed" })).toBeVisible();
    await expect(dialog).toContainText("Stale write rejected: expected version 1");
    await expect(dialog).toContainText("req-vis001-409");
    await expect(page.locator(".toast-region")).not.toContainText("Universe created");
    await expect(dialog.getByRole("button", { name: "Create universe" })).toBeEnabled();
    expect(intercepted).toBe(1);

    await dialog.getByRole("button", { name: "Close dialog" }).click();
    await expect(dialog).toBeHidden();
    await page.unroute(createPattern, conflictHandler);

    const storedUniverses = await listUniverseNames(request);
    expect(storedUniverses).not.toContain(attemptedName);
  });

  test("sections that need a world show an honest prompt while Archive stays global", async ({
    page,
  }) => {
    await page.goto("/#/studio/characters");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(page.getByRole("heading", { name: "No world selected" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Open Studio . Worlds/ })).toHaveAttribute(
      "href",
      "#/studio/worlds",
    );
    await expect(page.getByRole("link", { name: "Workspace settings" })).toHaveAttribute(
      "href",
      "#/settings/workspace",
    );
    // The world selector stays present and disabled only when no world exists at all.
    await expect(page.getByLabel("Workspace world")).toBeVisible();

    await page.goto("/#/observatory/timeline");
    await expect(page.getByTestId("observatory-view")).toBeVisible();
    await expect(page.getByRole("heading", { name: "No world selected" })).toBeVisible();

    await page.goto("/#/archive/sessions");
    await expect(page.getByTestId("archive-sessions")).toBeVisible();
    await expect(page.getByTestId("archive-sessions").getByText("No world selected")).toBeVisible();
    await expect(page.getByRole("button", { name: "New session" }).first()).toBeDisabled();

    await page.goto("/#/archive/library");
    await expect(page.getByTestId("archive-library")).toBeVisible();
    await expect(page.getByRole("heading", { name: "No world selected" })).toHaveCount(0);
    await expect(page.locator(".loading-state")).toHaveCount(0);
  });
});

async function listUniverseNames(request: APIRequestContext): Promise<string[]> {
  const response = await request.get(`${API_BASE}/universes?limit=100`);
  expect(response.ok()).toBeTruthy();
  const body = (await response.json()) as {
    readonly items: readonly { readonly name: string }[];
  };
  return body.items.map((item) => item.name);
}

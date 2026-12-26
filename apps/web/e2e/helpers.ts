import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const API_ORIGIN = "http://127.0.0.1:3100";
export const API_BASE = `${API_ORIGIN}/api/v1`;

export interface EntityRef {
  readonly id: string;
  readonly name: string;
}

export interface SeededWorld {
  readonly label: string;
  readonly universe: EntityRef;
  readonly world: EntityRef;
  readonly characters: readonly [EntityRef, EntityRef];
  readonly locations: readonly [EntityRef, EntityRef];
  readonly story: EntityRef;
  readonly sessionId: string;
  readonly relationshipId: string;
}

export function uniqueLabel(prefix: string): string {
  return `${prefix} ${Math.random().toString(36).slice(2, 8)}`;
}

async function postJson<T>(request: APIRequestContext, path: string, data: unknown): Promise<T> {
  const response = await request.post(`${API_BASE}${path}`, { data });
  if (!response.ok()) {
    throw new Error(`POST ${path} failed with ${response.status()}: ${await response.text()}`);
  }
  return (await response.json()) as T;
}

export async function listEventCount(request: APIRequestContext): Promise<number> {
  const response = await request.get(`${API_BASE}/events?limit=1`);
  expect(response.ok()).toBeTruthy();
  const body = (await response.json()) as { readonly total: number };
  return body.total;
}

/**
 * Seeds a complete world through the real HTTP API so browser tests can focus
 * on a specific environment. The zero-state test runs before any seeding.
 */
export async function appendEvent(
  request: APIRequestContext,
  worldId: string,
  eventType: string,
  payload: Readonly<Record<string, unknown>>,
  occurredAt: string = new Date().toISOString(),
): Promise<EntityRef> {
  return postJson<EntityRef>(request, "/events", {
    worldId,
    eventType,
    payload,
    occurredAt,
  });
}

export async function seedWorld(request: APIRequestContext, prefix: string): Promise<SeededWorld> {
  const label = uniqueLabel(prefix);
  const universe = await postJson<EntityRef>(request, "/universes", {
    name: `Universe ${label}`,
    description: "Seeded universe for browser verification.",
  });
  const world = await postJson<EntityRef>(request, "/worlds", {
    universeId: universe.id,
    name: `World ${label}`,
    description: "Seeded world for browser verification.",
  });
  const mara = await postJson<EntityRef>(request, "/characters", {
    worldId: world.id,
    name: `Mara ${label}`,
    description: "Cartographer of the tidal charts.",
    currentState: { status: "active" },
  });
  const tomas = await postJson<EntityRef>(request, "/characters", {
    worldId: world.id,
    name: `Tomas ${label}`,
    description: "Keeper of the signal lamps.",
    currentState: { status: "watchful" },
  });
  const harbor = await postJson<EntityRef>(request, "/locations", {
    worldId: world.id,
    name: `Harbor ${label}`,
    description: "A working harbor on the inner sound.",
    locationType: "region",
  });
  const lighthouse = await postJson<EntityRef>(request, "/locations", {
    worldId: world.id,
    name: `Lighthouse ${label}`,
    description: "A weathered tower above the harbor.",
    locationType: "landmark",
  });
  const relationship = await postJson<EntityRef>(request, "/relationships", {
    worldId: world.id,
    relationshipType: "ally",
    sourceEntityType: "character",
    sourceEntityId: mara.id,
    targetEntityType: "character",
    targetEntityId: tomas.id,
  });
  const story = await postJson<EntityRef>(request, "/stories", {
    worldId: world.id,
    name: `Story ${label}`,
    description: "A seeded narrative arc.",
    status: "in_progress",
  });
  const session = await postJson<{ readonly id: string }>(request, "/sessions", {
    storyId: story.id,
    worldId: world.id,
  });
  // Creation endpoints do not append events. Seed real immutable events through
  // the public API so Observatory, Archive and activity panels have genuine data.
  const base = Date.now() - 10_000;
  await appendEvent(request, world.id, "world.created", {}, new Date(base).toISOString());
  await appendEvent(
    request,
    world.id,
    "character.moved",
    { from: harbor.name, to: lighthouse.name },
    new Date(base + 1_000).toISOString(),
  );
  await appendEvent(
    request,
    world.id,
    "character.arrived",
    { location: lighthouse.name },
    new Date(base + 2_000).toISOString(),
  );
  await appendEvent(request, world.id, "scene.started", {}, new Date(base + 3_000).toISOString());
  return {
    label,
    universe,
    world,
    characters: [mara, tomas],
    locations: [harbor, lighthouse],
    story,
    sessionId: session.id,
    relationshipId: relationship.id,
  };
}

export function globalNav(page: Page) {
  return page.getByRole("navigation", { name: "Global" });
}

export async function openEnvironment(
  page: Page,
  environment: "Home" | "Studio" | "Observatory" | "Archive" | "Settings",
): Promise<void> {
  await globalNav(page).getByRole("link", { name: environment, exact: true }).click();
}

export function contextNav(
  page: Page,
  environment: "Studio" | "Observatory" | "Archive" | "Settings",
) {
  return page.getByRole("navigation", { name: `${environment} sections` });
}

export async function openSection(
  page: Page,
  environment: "Studio" | "Observatory" | "Archive" | "Settings",
  section: string,
): Promise<void> {
  await openEnvironment(page, environment);
  await contextNav(page, environment).getByRole("link", { name: section, exact: true }).click();
}

export async function selectWorkspaceWorld(page: Page, worldId: string): Promise<void> {
  const select = page.getByLabel("Workspace world");
  await expect(select).toBeEnabled();
  await select.selectOption(worldId);
  await expect(page.getByTestId("selected-world-id")).toHaveText(worldId);
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    return {
      innerWidth: window.innerWidth,
      docScrollWidth: doc.scrollWidth,
      docClientWidth: doc.clientWidth,
      bodyScrollWidth: body.scrollWidth,
      bodyClientWidth: body.clientWidth,
    };
  });
  expect(
    metrics.docScrollWidth,
    `document scrollWidth ${metrics.docScrollWidth} exceeds clientWidth ${metrics.docClientWidth} at ${metrics.innerWidth}px`,
  ).toBeLessThanOrEqual(metrics.docClientWidth + 1);
  expect(
    metrics.bodyScrollWidth,
    `body scrollWidth ${metrics.bodyScrollWidth} exceeds clientWidth ${metrics.bodyClientWidth}`,
  ).toBeLessThanOrEqual(metrics.bodyClientWidth + 1);
}

export async function expectRootAttributes(
  page: Page,
  expected: Readonly<Record<string, string>>,
): Promise<void> {
  const app = page.locator(".app");
  for (const [attribute, value] of Object.entries(expected)) {
    await expect(app).toHaveAttribute(attribute, value);
  }
}

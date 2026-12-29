import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { API_BASE, contextNav, seedWorld, selectWorkspaceWorld } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

interface EditableRecord {
  readonly id: string;
  readonly name: string;
  readonly version: number;
  readonly archivedAt: string | null;
  readonly description?: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly canonVersion?: number;
  readonly status?: string;
  readonly currentState?: {
    readonly status: string;
    readonly conditions: readonly string[];
  };
  readonly personality?: {
    readonly traits: readonly string[];
    readonly temperament: string | null;
  };
  readonly locationType?: string;
  readonly parentId?: string | null;
  readonly attributes?: Readonly<Record<string, unknown>>;
}

interface ListResponse {
  readonly items: readonly EditableRecord[];
  readonly total: number;
}

async function getRecord<T>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(`${API_BASE}${path}`);
  expect(response.ok(), `GET ${path} -> ${response.status()}`).toBeTruthy();
  return (await response.json()) as T;
}

async function activeIds(
  request: APIRequestContext,
  collection: string,
  worldId: string,
  includeArchived = false,
): Promise<readonly string[]> {
  const query = `worldId=${worldId}&limit=100${includeArchived ? "&includeArchived=true" : ""}`;
  const listed = await getRecord<ListResponse>(request, `/${collection}?${query}`);
  return listed.items.map((item) => item.id);
}

async function archiveFromRow(
  page: Page,
  kind: "character" | "location" | "story" | "world" | "universe",
  name: string,
): Promise<void> {
  await page.getByRole("button", { name: `Archive ${kind} ${name}` }).click();
  const dialog = page.getByRole("dialog", { name: `Archive ${kind}` });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(name);
  await dialog.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(dialog).toBeHidden();
}

async function expectArchived(
  page: Page,
  request: APIRequestContext,
  collection: string,
  id: string,
  worldId: string,
  toast: string,
): Promise<void> {
  await expect(page.locator(".toast-region")).toContainText(toast);
  const archived = await getRecord<EditableRecord>(request, `/${collection}/${id}`);
  if (collection === "stories") {
    // Stories are archived through their stored status instead of archivedAt.
    expect(archived.status).toBe("archived");
    expect(archived.version).toBeGreaterThan(1);
    return;
  }
  expect(archived.archivedAt, `${collection}/${id} archivedAt`).not.toBeNull();
  expect(archived.version).toBeGreaterThan(1);
  expect(await activeIds(request, collection, worldId), `${collection} active list`).not.toContain(
    id,
  );
  expect(
    await activeIds(request, collection, worldId, true),
    `${collection} includeArchived list`,
  ).toContain(id);
}

test.describe("PF-004 persisted edit flows across every stored record type", () => {
  test("edits universe, world, character, location, story and relationship and keeps them after reload", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const seed = await seedWorld(request, "PF004 edit");

    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await selectWorkspaceWorld(page, seed.world.id);

    // --- Universe -----------------------------------------------------------
    const renamedUniverse = `Universe edited ${seed.label}`;
    await page.getByRole("button", { name: `Edit universe ${seed.universe.name}` }).click();
    const universeDialog = page.getByRole("dialog", { name: "Edit universe" });
    await expect(universeDialog).toBeVisible();
    await universeDialog.getByRole("textbox", { name: "Name", exact: true }).fill(renamedUniverse);
    await universeDialog
      .getByRole("textbox", { name: "Description", exact: true })
      .fill("Universe description updated through the UI.");
    await universeDialog
      .getByRole("textbox", { name: "Metadata (JSON object)", exact: true })
      .fill('{"source":"ui-edit"}');
    await universeDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(universeDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Universe updated");
    await expect(page.getByRole("region", { name: "Universes" })).toContainText(renamedUniverse);
    const universe = await getRecord<EditableRecord>(request, `/universes/${seed.universe.id}`);
    expect(universe.name).toBe(renamedUniverse);
    expect(universe.description).toBe("Universe description updated through the UI.");
    expect(universe.metadata).toEqual({ source: "ui-edit" });
    expect(universe.version).toBe(2);

    // --- World --------------------------------------------------------------
    const renamedWorld = `World edited ${seed.label}`;
    await page.getByRole("button", { name: `Edit world ${seed.world.name}` }).click();
    const worldDialog = page.getByRole("dialog", { name: "Edit world" });
    await expect(worldDialog).toBeVisible();
    await expect(worldDialog).toContainText("Stored record v1");
    await worldDialog.getByRole("textbox", { name: "Name", exact: true }).fill(renamedWorld);
    await worldDialog.getByRole("spinbutton", { name: "Canon version", exact: true }).fill("3");
    await worldDialog
      .getByRole("textbox", { name: "Description", exact: true })
      .fill("World description updated through the UI.");
    await worldDialog
      .getByRole("textbox", { name: "Metadata (JSON object)", exact: true })
      .fill('{"canon":"edited"}');
    await worldDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(worldDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("World updated");
    await expect(page.getByRole("row", { name: new RegExp(renamedWorld) })).toBeVisible();
    expect(await getRecord<EditableRecord>(request, `/worlds/${seed.world.id}`)).toMatchObject({
      name: renamedWorld,
      canonVersion: 3,
      description: "World description updated through the UI.",
      metadata: { canon: "edited" },
      version: 2,
    });
    await expect(page.getByLabel("Workspace world")).toHaveValue(seed.world.id);
    await expect(page.getByLabel("Workspace world")).toContainText(renamedWorld);

    // --- Character ----------------------------------------------------------
    await contextNav(page, "Studio").getByRole("link", { name: "Characters", exact: true }).click();
    await expect(page.getByTestId("studio-characters")).toBeVisible();
    await page.getByRole("button", { name: `Edit character ${seed.characters[0].name}` }).click();
    const characterDialog = page.getByRole("dialog", { name: "Edit character" });
    await expect(characterDialog).toBeVisible();
    await characterDialog
      .getByRole("textbox", { name: "Current state", exact: true })
      .fill("rested");
    await characterDialog
      .getByRole("textbox", { name: "Conditions (comma separated)", exact: true })
      .fill("weary, curious, weary");
    await characterDialog
      .getByRole("textbox", { name: "Personality traits (comma separated)", exact: true })
      .fill("observant, kind");
    await characterDialog.getByRole("textbox", { name: "Temperament", exact: true }).fill("steady");
    await characterDialog
      .getByRole("textbox", { name: "Description", exact: true })
      .fill("Character description updated through the UI.");
    await characterDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(characterDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Character updated");
    const character = await getRecord<EditableRecord>(
      request,
      `/characters/${seed.characters[0].id}`,
    );
    expect(character.currentState).toMatchObject({
      status: "rested",
      conditions: ["weary", "curious"],
    });
    expect(character.personality).toMatchObject({
      traits: ["observant", "kind"],
      temperament: "steady",
    });
    expect(character.description).toBe("Character description updated through the UI.");
    expect(character.version).toBe(2);
    await expect(
      page.locator(".character-card", { hasText: seed.characters[0].name }),
    ).toContainText("rested");

    // --- Location -----------------------------------------------------------
    await contextNav(page, "Studio").getByRole("link", { name: "Locations", exact: true }).click();
    await expect(page.getByTestId("studio-locations")).toBeVisible();
    const renamedLocation = `Harbor edited ${seed.label}`;
    await page.getByRole("button", { name: `Edit location ${seed.locations[0].name}` }).click();
    const locationDialog = page.getByRole("dialog", { name: "Edit location" });
    await expect(locationDialog).toBeVisible();
    await locationDialog.getByRole("textbox", { name: "Name", exact: true }).fill(renamedLocation);
    await locationDialog.getByLabel("Type").selectOption("settlement");
    await locationDialog.getByLabel("Parent location").selectOption(seed.locations[1].id);
    await locationDialog
      .getByRole("textbox", { name: "Description", exact: true })
      .fill("Location description updated through the UI.");
    await locationDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(locationDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Location updated");
    const location = await getRecord<EditableRecord>(request, `/locations/${seed.locations[0].id}`);
    expect(location).toMatchObject({
      name: renamedLocation,
      locationType: "settlement",
      parentId: seed.locations[1].id,
      version: 2,
    });
    await expect(page.getByRole("row", { name: new RegExp(renamedLocation) })).toContainText(
      "settlement",
    );

    // --- Story --------------------------------------------------------------
    await contextNav(page, "Studio").getByRole("link", { name: "Stories", exact: true }).click();
    await expect(page.getByTestId("studio-stories")).toBeVisible();
    const renamedStory = `Story edited ${seed.label}`;
    await page.getByRole("button", { name: `Edit story ${seed.story.name}` }).click();
    const storyDialog = page.getByRole("dialog", { name: "Edit story" });
    await expect(storyDialog).toBeVisible();
    await storyDialog.getByRole("textbox", { name: "Name", exact: true }).fill(renamedStory);
    await storyDialog.getByLabel("Status").selectOption("completed");
    await storyDialog
      .getByRole("textbox", { name: "Description", exact: true })
      .fill("Story description updated through the UI.");
    await storyDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(storyDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Story updated");
    expect(await getRecord<EditableRecord>(request, `/stories/${seed.story.id}`)).toMatchObject({
      name: renamedStory,
      status: "completed",
      version: 2,
    });
    await expect(page.getByRole("row", { name: new RegExp(renamedStory) })).toContainText(
      "completed",
    );

    // --- Relationship -------------------------------------------------------
    await page.goto("/#/observatory/relationships");
    await expect(page.getByTestId("observatory-relationships")).toBeVisible();
    await expect(page.getByRole("row", { name: /ally/ })).toBeVisible();
    await page.getByRole("button", { name: "Edit relationship ally" }).click();
    const relationshipDialog = page.getByRole("dialog", { name: "Edit relationship" });
    await expect(relationshipDialog).toBeVisible();
    await relationshipDialog
      .getByRole("textbox", { name: "Attributes (JSON object)", exact: true })
      .fill('{"trust":0.8}');
    await relationshipDialog
      .getByRole("textbox", { name: "Metadata (JSON object)", exact: true })
      .fill('{"note":"updated"}');
    await relationshipDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(relationshipDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Relationship updated");
    expect(
      await getRecord<EditableRecord>(request, `/relationships/${seed.relationshipId}`),
    ).toMatchObject({
      attributes: { trust: 0.8 },
      metadata: { note: "updated" },
      version: 2,
    });

    // Everything survives a full page reload and fresh API reads.
    await page.reload();
    await expect(page.getByTestId("observatory-relationships")).toBeVisible();
    await expect(page.getByRole("row", { name: /ally/ })).toContainText("v2");
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(page.getByRole("region", { name: "Universes" })).toContainText(renamedUniverse);
    await expect(page.getByRole("row", { name: new RegExp(renamedWorld) })).toBeVisible();
    await expect(page.getByLabel("Workspace world")).toHaveValue(seed.world.id);
    await expect(page.getByLabel("Workspace world")).toContainText(renamedWorld);
  });

  test("rejects a stale edit with the server conflict and keeps the newer stored record", async ({
    page,
    request,
  }) => {
    const seed = await seedWorld(request, "PF004 stale");
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();

    await page.getByRole("button", { name: `Edit world ${seed.world.name}` }).click();
    const dialog = page.getByRole("dialog", { name: "Edit world" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Stored record v1");

    // Another writer updates the same record after the dialog loaded v1.
    const externalName = `World external ${seed.label}`;
    const external = await request.patch(`${API_BASE}/worlds/${seed.world.id}`, {
      data: { name: externalName, expectedVersion: 1 },
    });
    expect(external.status()).toBe(200);

    await dialog.getByRole("textbox", { name: "Name", exact: true }).fill("World stale attempt");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Operation failed" })).toBeVisible();
    await expect(dialog).toContainText(/modified concurrently|CONFLICT/i);
    await expect(page.locator(".toast-region")).not.toContainText("World updated");
    await expect(dialog.getByRole("button", { name: "Save changes" })).toBeEnabled();

    // The stored record still holds the newer external write, not the stale form.
    expect(await getRecord<EditableRecord>(request, `/worlds/${seed.world.id}`)).toMatchObject({
      name: externalName,
      version: 2,
    });
    await dialog.getByRole("button", { name: "Close dialog" }).click();
    await expect(dialog).toBeHidden();
    // Reloading reads the newer stored record; the rejected form changed nothing.
    await page.reload();
    await expect(page.getByRole("row", { name: new RegExp(externalName) })).toBeVisible();
  });
});

test.describe("PF-004 persisted archive flows", () => {
  test("archives relationships and records with confirmation, clears archived world selection and persists", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const seed = await seedWorld(request, "PF004 archive");
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await selectWorkspaceWorld(page, seed.world.id);

    // --- Relationship -------------------------------------------------------
    await page.goto("/#/observatory/relationships");
    await expect(page.getByTestId("observatory-relationships")).toBeVisible();
    await expect(page.getByRole("row", { name: /ally/ })).toBeVisible();
    await page.getByRole("button", { name: "Archive relationship ally" }).click();
    const relationshipDialog = page.getByRole("dialog", { name: "Archive relationship" });
    await expect(relationshipDialog).toBeVisible();
    await expect(relationshipDialog).toContainText(seed.characters[0].name);
    await relationshipDialog.getByRole("button", { name: "Archive", exact: true }).click();
    await expect(relationshipDialog).toBeHidden();
    await expectArchived(
      page,
      request,
      "relationships",
      seed.relationshipId,
      seed.world.id,
      "Relationship archived",
    );
    await expect(page.getByRole("row", { name: /ally/ })).toHaveCount(0);

    // --- Character ----------------------------------------------------------
    await page.goto("/#/studio/characters");
    await expect(page.getByTestId("studio-characters")).toBeVisible();
    await expect(
      page.locator(".character-card", { hasText: seed.characters[0].name }),
    ).toBeVisible();
    await archiveFromRow(page, "character", seed.characters[0].name);
    await expectArchived(
      page,
      request,
      "characters",
      seed.characters[0].id,
      seed.world.id,
      "Character archived",
    );
    await expect(page.locator(".character-card", { hasText: seed.characters[0].name })).toHaveCount(
      0,
    );

    // --- Location -----------------------------------------------------------
    await page.goto("/#/studio/locations");
    await expect(page.getByTestId("studio-locations")).toBeVisible();
    await archiveFromRow(page, "location", seed.locations[0].name);
    await expectArchived(
      page,
      request,
      "locations",
      seed.locations[0].id,
      seed.world.id,
      "Location archived",
    );
    await expect(page.getByRole("row", { name: new RegExp(seed.locations[0].name) })).toHaveCount(
      0,
    );

    // --- Story --------------------------------------------------------------
    await page.goto("/#/studio/stories");
    await expect(page.getByTestId("studio-stories")).toBeVisible();
    await archiveFromRow(page, "story", seed.story.name);
    await expectArchived(page, request, "stories", seed.story.id, seed.world.id, "Story archived");
    await expect(page.getByRole("heading", { name: "No stories in this world" })).toBeVisible();

    // --- World --------------------------------------------------------------
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(page.getByTestId("selected-world-id")).toHaveText(seed.world.id);
    await archiveFromRow(page, "world", seed.world.name);
    await expect(page.locator(".toast-region")).toContainText("World archived");
    await expect(page.getByTestId("selected-world-id")).toHaveText("none");
    await expect(page.getByLabel("Workspace world")).toHaveValue("");
    await expect(page.getByRole("row", { name: new RegExp(seed.world.name) })).toHaveCount(0);
    await expect(
      page.locator(".universe-chip").filter({ hasText: seed.universe.name }),
    ).toContainText("0 world(s)");
    const world = await getRecord<EditableRecord>(request, `/worlds/${seed.world.id}`);
    expect(world.archivedAt).not.toBeNull();
    expect(world.version).toBe(2);
    const activeWorlds = await getRecord<ListResponse>(
      request,
      `/worlds?universeId=${seed.universe.id}&limit=100`,
    );
    expect(activeWorlds.items.map((item) => item.id)).not.toContain(seed.world.id);
    const allWorlds = await getRecord<ListResponse>(
      request,
      `/worlds?universeId=${seed.universe.id}&limit=100&includeArchived=true`,
    );
    expect(allWorlds.items.map((item) => item.id)).toContain(seed.world.id);

    // Reloading keeps the archived world hidden and the cleared selection intact.
    await page.reload();
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(page.getByTestId("selected-world-id")).toHaveText("none");
    await expect(page.getByRole("row", { name: new RegExp(seed.world.name) })).toHaveCount(0);
    await expect(
      page.locator(".universe-chip").filter({ hasText: seed.universe.name }),
    ).toContainText("0 world(s)");

    // --- Universe -----------------------------------------------------------
    await archiveFromRow(page, "universe", seed.universe.name);
    await expect(page.locator(".toast-region")).toContainText("Universe archived");
    await expect(
      page.locator(".universe-chip").filter({ hasText: seed.universe.name }),
    ).toHaveCount(0);
    const universe = await getRecord<EditableRecord>(request, `/universes/${seed.universe.id}`);
    expect(universe.archivedAt).not.toBeNull();
    expect(universe.version).toBe(2);
    const activeUniverses = await getRecord<ListResponse>(request, "/universes?limit=100");
    expect(activeUniverses.items.map((item) => item.id)).not.toContain(seed.universe.id);
    const allUniverses = await getRecord<ListResponse>(
      request,
      "/universes?limit=100&includeArchived=true",
    );
    expect(allUniverses.items.map((item) => item.id)).toContain(seed.universe.id);

    await page.reload();
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(
      page.locator(".universe-chip").filter({ hasText: seed.universe.name }),
    ).toHaveCount(0);

    // Archive keeps every archived record visible for preservation and review.
    await page.goto("/#/archive/library");
    const library = page.getByTestId("archive-library");
    await expect(library).toBeVisible();
    await expect(library.getByRole("row", { name: new RegExp(seed.world.name) })).toBeVisible();
    await library.getByRole("tab", { name: "Universes" }).click();
    await expect(library.getByRole("row", { name: new RegExp(seed.universe.name) })).toBeVisible();
    await library.getByRole("tab", { name: "Characters" }).click();
    await expect(
      library.getByRole("row", { name: new RegExp(seed.characters[0].name) }),
    ).toBeVisible();
    await library.getByRole("tab", { name: "Locations" }).click();
    await expect(
      library.getByRole("row", { name: new RegExp(seed.locations[0].name) }),
    ).toBeVisible();
    await library.getByRole("tab", { name: "Stories" }).click();
    await expect(library.getByRole("row", { name: new RegExp(seed.story.name) })).toBeVisible();
  });
});

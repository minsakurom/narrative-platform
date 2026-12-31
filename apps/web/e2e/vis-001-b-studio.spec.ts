import { expect, test } from "@playwright/test";
import {
  appendEvent,
  contextNav,
  expectNoHorizontalOverflow,
  globalNav,
  listEventCount,
  openEnvironment,
  openSection,
  seedWorld,
} from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

test.describe("VIS-001 Studio creation and shell context", () => {
  test("creates universe, world, character, location and story through real dialogs", async ({
    page,
    request,
  }) => {
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(contextNav(page, "Studio").getByRole("link")).toHaveText([
      "Worlds",
      "Stories",
      "Characters",
      "Locations",
      "Conversations",
      "Continuities",
    ]);
    await expect(page.getByRole("heading", { name: "No universe yet" })).toBeVisible();
    await expect(page.getByRole("button", { name: "New world" })).toBeDisabled();

    const eventsBefore = await listEventCount(request);
    const label = Math.random().toString(36).slice(2, 8);
    const universeName = `Universe UI ${label}`;
    const worldName = `World UI ${label}`;
    const characterName = `Mara UI ${label}`;
    const locationName = `Harbor UI ${label}`;
    const storyName = `Story UI ${label}`;

    // --- Universe -----------------------------------------------------------
    await page.getByRole("button", { name: "New universe" }).first().click();
    const universeDialog = page.getByRole("dialog", { name: "New universe" });
    await expect(universeDialog).toBeVisible();
    await universeDialog.getByLabel("Name", { exact: true }).fill(universeName);
    await universeDialog.getByLabel("Description", { exact: true }).fill("Created through the UI.");
    await universeDialog.getByRole("button", { name: "Create universe" }).click();
    await expect(universeDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Universe created");
    await expect(page.getByRole("region", { name: "Universes" })).toContainText(universeName);
    await expect(page.getByRole("button", { name: "New world" }).first()).toBeEnabled();

    // --- World --------------------------------------------------------------
    await page.getByRole("button", { name: "New world" }).first().click();
    const worldDialog = page.getByRole("dialog", { name: "New world" });
    await expect(worldDialog.getByRole("combobox", { name: "Universe" })).toHaveValue(/.+/);
    await worldDialog.getByLabel("Name", { exact: true }).fill(worldName);
    await worldDialog.getByLabel("Description", { exact: true }).fill("Created through the UI.");
    await worldDialog.getByRole("button", { name: "Create world" }).click();
    await expect(worldDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("World created");

    await expect(page.getByTestId("selected-world-id")).not.toHaveText("none");
    const worldId = (await page.getByTestId("selected-world-id").textContent()) ?? "";
    expect(worldId.length).toBeGreaterThan(8);
    await expect(page.getByLabel("Workspace world")).toHaveValue(worldId);

    // Creating a world selects it and opens its inspector.
    const inspector = page.getByTestId("inspector-panel");
    await expect(inspector).toBeVisible();
    await expect(inspector.getByRole("heading", { name: worldName, level: 2 })).toBeVisible();
    await expect(inspector.getByTestId("inspector-content")).toContainText("World ID");
    await expect(inspector.getByTestId("inspector-content")).toContainText(worldId);
    await expect(page.getByRole("row", { name: new RegExp(worldName) })).toBeVisible();

    // Search filters the loaded rows and can be cleared.
    const worldsSection = page.getByTestId("studio-worlds");
    await worldsSection.getByRole("searchbox", { name: "Search worlds" }).fill("no-such-world");
    await expect(worldsSection.getByText("No worlds match this filter.")).toBeVisible();
    await worldsSection.getByRole("button", { name: "Clear search worlds" }).click();
    await expect(worldsSection.getByRole("row", { name: new RegExp(worldName) })).toBeVisible();

    // Toggle the inspector from the topbar.
    await page.getByRole("button", { name: "Hide inspector" }).click();
    await expect(page.getByTestId("inspector-panel")).toHaveCount(0);
    await page.getByRole("button", { name: "Show inspector" }).click();
    await expect(page.getByTestId("inspector-panel")).toBeVisible();

    // --- Character ----------------------------------------------------------
    await contextNav(page, "Studio").getByRole("link", { name: "Characters", exact: true }).click();
    await expect(page).toHaveURL(/#\/studio\/characters$/);
    await expect(page.getByRole("heading", { name: "No characters in this world" })).toBeVisible();
    await page
      .getByTestId("studio-characters")
      .getByRole("button", { name: "New character" })
      .first()
      .click();
    const characterDialog = page.getByRole("dialog", { name: "New character" });
    await characterDialog.getByLabel("Name", { exact: true }).fill(characterName);
    await characterDialog.getByRole("textbox", { name: /^Initial state/ }).fill("weary");
    await characterDialog
      .getByLabel("Description", { exact: true })
      .fill("Arrived on the night tide.");
    await characterDialog.getByRole("button", { name: "Create character" }).click();
    await expect(characterDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Character created");
    const characterCard = page.locator(".character-card", { hasText: characterName });
    await expect(characterCard).toContainText("weary");
    await characterCard.getByRole("button", { name: "Inspect" }).click();
    await expect(
      page.getByTestId("inspector-panel").getByRole("heading", { name: characterName, level: 2 }),
    ).toBeVisible();
    await expect(page.getByTestId("inspector-content")).toContainText("Character ID");
    await expect(page.getByTestId("inspector-content")).toContainText("weary");

    // Search + clear on characters.
    const charactersSection = page.getByTestId("studio-characters");
    await charactersSection.getByRole("searchbox", { name: "Search characters" }).fill("zzzz");
    await expect(charactersSection.getByText("No characters match this filter.")).toBeVisible();
    await charactersSection.getByRole("button", { name: "Clear search characters" }).click();
    await expect(
      charactersSection.locator(".character-card", { hasText: characterName }),
    ).toBeVisible();

    // --- Location -----------------------------------------------------------
    await contextNav(page, "Studio").getByRole("link", { name: "Locations", exact: true }).click();
    await expect(page).toHaveURL(/#\/studio\/locations$/);
    await expect(page.getByRole("heading", { name: "No locations in this world" })).toBeVisible();
    await page
      .getByTestId("studio-locations")
      .getByRole("button", { name: "New location" })
      .first()
      .click();
    const locationDialog = page.getByRole("dialog", { name: "New location" });
    await locationDialog.getByLabel("Name", { exact: true }).fill(locationName);
    await locationDialog.getByRole("combobox", { name: "Type" }).selectOption("settlement");
    await locationDialog
      .getByLabel("Description", { exact: true })
      .fill("A settlement on the sound.");
    await locationDialog.getByRole("button", { name: "Create location" }).click();
    await expect(locationDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Location created");
    const locationRow = page.getByRole("row", { name: new RegExp(locationName) });
    await expect(locationRow).toContainText("settlement");
    await locationRow.click();
    await expect(
      page.getByTestId("inspector-panel").getByRole("heading", { name: locationName, level: 2 }),
    ).toBeVisible();
    await expect(page.getByTestId("inspector-content")).toContainText("Location ID");

    // --- Story --------------------------------------------------------------
    await contextNav(page, "Studio").getByRole("link", { name: "Stories", exact: true }).click();
    await expect(page).toHaveURL(/#\/studio\/stories$/);
    await expect(page.getByRole("heading", { name: "No stories in this world" })).toBeVisible();
    await page
      .getByTestId("studio-stories")
      .getByRole("button", { name: "New story" })
      .first()
      .click();
    const storyDialog = page.getByRole("dialog", { name: "New story" });
    await storyDialog.getByLabel("Name", { exact: true }).fill(storyName);
    await storyDialog.getByRole("combobox", { name: "Status" }).selectOption("in_progress");
    await storyDialog.getByLabel("Description", { exact: true }).fill("A crossing in three parts.");
    await storyDialog.getByRole("button", { name: "Create story" }).click();
    await expect(storyDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Story created");
    const storyRow = page.getByRole("row", { name: new RegExp(storyName) });
    await expect(storyRow).toContainText("in_progress");
    await storyRow.click();
    await expect(
      page.getByTestId("inspector-panel").getByRole("heading", { name: storyName, level: 2 }),
    ).toBeVisible();
    await expect(page.getByTestId("inspector-content")).toContainText("Story ID");
    await expect(page.getByTestId("inspector-content")).toContainText("v1");

    // Keyboard activation of a table row also updates the inspector.
    await page.getByRole("row", { name: new RegExp(storyName) }).focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByTestId("inspector-panel").getByRole("heading", { name: storyName, level: 2 }),
    ).toBeVisible();

    // --- Activity panel -----------------------------------------------------
    // Record and character creation do not append events by themselves; append
    // one real event through the API, then verify the panel refreshes to show it.
    await appendEvent(request, worldId, "world.created", {});
    await page.getByRole("button", { name: "Show activity" }).click();
    const activity = page.getByTestId("activity-panel");
    await expect(activity).toBeVisible();
    await expect(
      activity.getByRole("heading", { name: "Studio activity", level: 2 }),
    ).toBeVisible();
    await expect(activity).toContainText(worldName);

    // Refresh activity through the panel control to pick up the appended event.
    await activity.getByRole("button", { name: "Refresh activity" }).click();
    await expect(activity.locator(".event-feed__item").first()).toBeVisible();
    await expect(activity).toContainText("world.created");

    // --- Context preservation across environments ---------------------------
    const eventsAfterCreation = await listEventCount(request);
    expect(eventsAfterCreation).toBeGreaterThan(eventsBefore);

    await openEnvironment(page, "Observatory");
    await expect(page).toHaveURL(/#\/observatory\/relationships$/);
    await expect(page.getByTestId("selected-world-id")).toHaveText(worldId);
    await expect(page.getByLabel("Workspace world")).toHaveValue(worldId);
    await expect(page.getByTestId("world-context-note")).toContainText(worldName);
    await expect(page.getByTestId("inspector-panel")).toHaveCount(0);
    await expect(page.getByTestId("activity-panel")).toHaveCount(0);

    // Environment switching does not trigger narrative operations.
    expect(await listEventCount(request)).toBe(eventsAfterCreation);

    // Studio returns to its last section and restores its panel state.
    await openEnvironment(page, "Studio");
    await expect(page).toHaveURL(/#\/studio\/stories$/);
    await expect(page.getByTestId("selected-world-id")).toHaveText(worldId);
    await expect(page.getByTestId("inspector-panel")).toBeVisible();
    await expect(page.getByTestId("activity-panel")).toBeVisible();
    expect(await listEventCount(request)).toBe(eventsAfterCreation);

    // Escape closes open environment panels.
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("inspector-panel")).toHaveCount(0);
    await expect(page.getByTestId("activity-panel")).toHaveCount(0);

    // Home reflects the real selected world and recent data.
    await globalNav(page).getByRole("link", { name: "Home", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: `Continue working in ${worldName}` }),
    ).toBeVisible();
    await expect(
      page.getByTestId("home-view").getByRole("heading", { name: worldName, level: 3 }),
    ).toBeVisible();
    await expect(page.getByTestId("home-view")).toContainText("world.created");
    await expectNoHorizontalOverflow(page);
  });

  test("requires a selected world for Studio and Observatory sections", async ({
    page,
    request,
  }) => {
    await seedWorld(request, "NoWorld");
    await page.goto("/#/observatory/relationships");
    await expect(page.getByRole("heading", { name: "No world selected" })).toBeVisible();
    await expect(page.getByRole("button", { name: "New relationship" })).toBeDisabled();

    await openSection(page, "Studio", "Characters");
    await expect(page.getByRole("heading", { name: "No world selected" })).toBeVisible();
    await expect(page.getByRole("button", { name: "New character" })).toBeDisabled();
    await page.getByRole("link", { name: "Open Studio · Worlds" }).first().click();
    await expect(page).toHaveURL(/#\/studio\/worlds$/);
  });
});

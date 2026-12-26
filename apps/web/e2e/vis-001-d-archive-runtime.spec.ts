import { expect, test } from "@playwright/test";
import { contextNav, seedWorld, selectWorkspaceWorld } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

test.describe("VIS-001 Archive and runtime console", () => {
  test("catalogs records, shows honest version history limits and runs session commands", async ({
    page,
    request,
  }) => {
    const seed = await seedWorld(request, "Archive");
    await page.goto("/#/archive/library");
    await selectWorkspaceWorld(page, seed.world.id);
    await expect(page).toHaveURL(/#\/archive\/library$/);

    // --- Library ------------------------------------------------------------
    const library = page.getByTestId("archive-library");
    await expect(library).toBeVisible();
    await expect(contextNav(page, "Archive").getByRole("link")).toHaveText([
      "Library",
      "Versions",
      "Event history",
      "Sessions",
    ]);

    const worldsTab = page.getByRole("tab", { name: /^Worlds \(\d+\)$/ });
    await expect(worldsTab).toHaveAttribute("aria-selected", "true");
    await worldsTab.focus();
    await page.keyboard.press("ArrowRight");
    const universesTab = page.getByRole("tab", { name: /^Universes \(\d+\)$/ });
    await expect(universesTab).toHaveAttribute("aria-selected", "true");
    await expect(universesTab).toBeFocused();

    const charactersTab = page.getByRole("tab", { name: /^Characters \(\d+\)$/ });
    await charactersTab.click();
    await expect(charactersTab).toHaveAttribute("aria-selected", "true");
    const characterRow = page.getByRole("row", { name: new RegExp(seed.characters[0].name) });
    await expect(characterRow).toBeVisible();
    await characterRow.click();
    await expect(
      page
        .getByTestId("inspector-panel")
        .getByRole("heading", { name: seed.characters[0].name, level: 2 }),
    ).toBeVisible();
    await expect(page.getByTestId("inspector-content")).toContainText(seed.characters[0].id);
    await expect(page.getByTestId("inspector-content")).toContainText(seed.world.id);

    // Library search filters the active tab and can be cleared.
    await library.getByRole("searchbox", { name: "Search library" }).fill("no-such-record-xyz");
    await expect(library.getByText("No characters match this filter.")).toBeVisible();
    await library.getByRole("button", { name: "Clear search library" }).click();
    await expect(characterRow).toBeVisible();

    // The catalog is global even when no workspace world is selected.
    await page.getByLabel("Workspace world").selectOption("");
    await expect(page.getByTestId("selected-world-id")).toHaveText("none");
    await expect(characterRow).toBeVisible();
    await selectWorkspaceWorld(page, seed.world.id);

    // --- Versions -----------------------------------------------------------
    await contextNav(page, "Archive").getByRole("link", { name: "Versions", exact: true }).click();
    await expect(page).toHaveURL(/#\/archive\/versions$/);
    const versions = page.getByTestId("archive-versions");
    await expect(versions).toBeVisible();
    await expect(versions).toContainText("Current versions only");
    await expect(versions).toContainText("does not expose previous revisions");
    await expect(
      versions.getByRole("row", { name: new RegExp(seed.characters[0].name) }),
    ).toBeVisible();
    const universeRow = versions.getByRole("row", {
      name: new RegExp(`^Universe ${seed.universe.name}`),
    });
    await expect(universeRow).toBeVisible();

    await versions.getByRole("combobox", { name: "Record type" }).selectOption("Character");
    await expect(universeRow).toHaveCount(0);
    await expect(
      versions.getByRole("row", { name: new RegExp(seed.characters[0].name) }),
    ).toBeVisible();
    await versions.getByRole("searchbox", { name: "Search versions" }).fill("no-such-record-xyz");
    await expect(versions.getByText("No records match these filters.")).toBeVisible();
    await versions.getByRole("button", { name: "Clear search versions" }).click();
    await versions.getByRole("combobox", { name: "Record type" }).selectOption("all");

    // --- Event history ------------------------------------------------------
    await contextNav(page, "Archive")
      .getByRole("link", { name: "Event history", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/archive\/events$/);
    const eventHistory = page.getByTestId("archive-events");
    await expect(eventHistory).toBeVisible();
    const historyRow = eventHistory.getByRole("row", { name: /world\.created/ }).first();
    await expect(historyRow).toBeVisible();
    await historyRow.click();
    await expect(
      page.getByTestId("inspector-panel").getByRole("heading", { name: "world.created", level: 2 }),
    ).toBeVisible();
    await expect(page.getByTestId("inspector-content")).toContainText("Event ID");
    await eventHistory
      .getByRole("searchbox", { name: "Search event history" })
      .fill("no-such-event-xyz");
    await expect(eventHistory.getByText("No events match this filter.")).toBeVisible();
    await eventHistory.getByRole("button", { name: "Clear search event history" }).click();
    await expect(historyRow).toBeVisible();

    // --- Sessions -----------------------------------------------------------
    await contextNav(page, "Archive").getByRole("link", { name: "Sessions", exact: true }).click();
    await expect(page).toHaveURL(/#\/archive\/sessions$/);
    const sessions = page.getByTestId("archive-sessions");
    await expect(sessions).toBeVisible();

    // Open the seeded session and verify recovery state is reported by the API.
    const sessionRow = sessions.getByRole("row", { name: new RegExp(seed.sessionId.slice(0, 8)) });
    await expect(sessionRow).toContainText("Created");
    await sessionRow.click();
    const inspector = page.getByTestId("inspector-panel");
    await expect(inspector.getByRole("heading", { name: /^Session /, level: 2 })).toBeVisible();
    const recovery = page.getByTestId("recovery-status");
    await expect(recovery).toContainText("Consistent");
    await expect(recovery).toContainText("Sequence contiguous");

    // Runtime owns transitions: Resume from Created is rejected by the backend.
    await inspector.getByRole("button", { name: "Resume", exact: true }).click();
    const outcome = page.getByTestId("session-outcome");
    await expect(outcome).toHaveAttribute("data-tone", "error");
    await expect(outcome).toContainText("resume rejected by the runtime");
    await expect(outcome).toContainText("INVALID_TRANSITION");
    await expect(inspector.getByTestId("inspector-content")).toContainText("Created");

    // Valid transition: start the session.
    await inspector.getByRole("button", { name: "Start", exact: true }).click();
    await expect(outcome).toHaveAttribute("data-tone", "success");
    await expect(outcome).toContainText("start committed");
    await expect(outcome).toContainText("Session is now Active");
    await expect(outcome).toContainText("0 delivered, 0 failed, 0 pending");
    await expect(inspector.getByTestId("inspector-content")).toContainText("Active");
    await expect(recovery).toContainText("v2");

    // Interaction console: real character.move interaction is committed.
    await inspector.getByLabel("Interaction type").fill("character.move");
    await inspector.getByLabel("Payload (JSON object)").fill(
      JSON.stringify({
        characterId: seed.characters[0].id,
        locationId: seed.locations[1].id,
      }),
    );
    await inspector.getByRole("button", { name: "Send interaction" }).click();
    await expect(outcome).toHaveAttribute("data-tone", "success");
    await expect(outcome).toContainText("Interaction committed");
    await expect(outcome).toContainText("Interaction recorded for character.move");
    await expect(outcome).toContainText("0 delivered, 0 failed, 0 pending");

    // Unsupported interaction type is rejected by the runtime, not faked.
    await inspector.getByLabel("Interaction type").fill("bogus.type");
    await inspector.getByLabel("Payload (JSON object)").fill("{}");
    await inspector.getByRole("button", { name: "Send interaction" }).click();
    await expect(outcome).toHaveAttribute("data-tone", "error");
    await expect(outcome).toContainText("Interaction rejected by the runtime");
    await expect(outcome).toContainText("COMMAND_NOT_SUPPORTED");

    // Invalid interaction payload is caught client-side before any request.
    await inspector.getByLabel("Interaction type").fill("character.move");
    await inspector.getByLabel("Payload (JSON object)").fill("[not-an-object]");
    await inspector.getByRole("button", { name: "Send interaction" }).click();
    await expect(outcome).toHaveAttribute("data-tone", "error");
    await expect(outcome).toContainText("Interaction not sent");
    await expect(outcome).toContainText("must be a valid JSON object");

    // --- Committed with publication failure ---------------------------------
    await page.route(`**/api/v1/sessions/${seed.sessionId}/pause`, async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as {
        publication: { delivered: number; failed: number; pending: number };
      };
      body.publication = { delivered: 0, failed: 1, pending: 0 };
      await route.fulfill({ response, json: body });
    });
    await inspector.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(outcome).toHaveAttribute("data-tone", "warning");
    await expect(outcome).toContainText("Committed with publication failure");
    await expect(outcome).toContainText("publication is incomplete");
    await expect(outcome).toContainText("0 delivered, 1 failed, 0 pending");
    await expect(page.locator(".toast-region")).toContainText("Committed with publication failure");
    // The state really was committed on the backend: the inspector and list agree.
    await expect(inspector.getByTestId("inspector-content")).toContainText("Paused");
    await expect(recovery).toContainText("v3");
    await expect(sessionRow).toContainText("Paused");
    await page.unroute(`**/api/v1/sessions/${seed.sessionId}/pause`);

    // --- Unknown outcome ----------------------------------------------------
    await page.route(`**/api/v1/sessions/${seed.sessionId}/resume`, (route) =>
      route.abort("failed"),
    );
    await inspector.getByRole("button", { name: "Resume", exact: true }).click();
    await expect(outcome).toHaveAttribute("data-tone", "warning");
    await expect(outcome).toContainText("Outcome unknown");
    await expect(outcome).toContainText("may or may not have been committed");
    await expect(outcome).toContainText("Unable to reach the Narrative Platform server");
    await expect(page.locator(".toast-region")).toContainText("Outcome unknown");
    // Recovery was refreshed and shows the real backend state is still Paused v3.
    await expect(recovery).toContainText("v3");
    await expect(inspector.getByTestId("inspector-content")).toContainText("Paused");
    await page.unroute(`**/api/v1/sessions/${seed.sessionId}/resume`);

    // A subsequent valid command still works after the uncertain outcome.
    await inspector.getByRole("button", { name: "Finish", exact: true }).click();
    await expect(outcome).toHaveAttribute("data-tone", "success");
    await expect(outcome).toContainText("finish committed");
    await expect(inspector.getByTestId("inspector-content")).toContainText("Completed");
    await expect(sessionRow).toContainText("Completed");

    // Create a fresh session through the real dialog; it becomes the inspector selection.
    await sessions.getByRole("button", { name: "New session" }).click();
    const sessionDialog = page.getByRole("dialog", { name: "New session" });
    await expect(sessionDialog.getByRole("combobox", { name: "Story" })).toHaveValue(/.+/);
    await sessionDialog.getByRole("button", { name: "Create session" }).click();
    await expect(sessionDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Session created");
    await expect(inspector.getByTestId("inspector-content")).toContainText("Created");
    await expect(sessions.getByRole("row", { name: /Created/ })).toHaveCount(1);
  });
});

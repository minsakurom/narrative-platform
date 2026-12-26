import { expect, test } from "@playwright/test";
import { contextNav, expectNoHorizontalOverflow, seedWorld, selectWorkspaceWorld } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

test.describe("VIS-001 Observatory analysis surfaces", () => {
  test("renders graph, timeline, events, derived analysis and read-only simulations from real records", async ({
    page,
    request,
  }) => {
    const seed = await seedWorld(request, "Obs");
    await page.goto("/#/observatory/relationships");
    await selectWorkspaceWorld(page, seed.world.id);

    // --- Relationships ------------------------------------------------------
    await expect(page.getByTestId("observatory-relationships")).toBeVisible();
    const graph = page.getByRole("img", {
      name: "Relationship graph with 4 entities and 1 connections",
    });
    await expect(graph).toBeVisible();
    await expect(graph.locator("desc")).toContainText(
      `ally: ${seed.characters[0].name} → ${seed.characters[1].name}`,
    );
    const allyRow = page.getByRole("row", { name: /ally/ });
    await expect(allyRow).toContainText(seed.characters[0].name);
    await expect(allyRow).toContainText(seed.characters[1].name);
    await allyRow.click();
    await expect(
      page
        .getByTestId("inspector-panel")
        .getByRole("heading", { name: "ally relationship", level: 2 }),
    ).toBeVisible();
    await expect(page.getByTestId("inspector-content")).toContainText(seed.characters[0].id);
    await expect(page.getByTestId("inspector-content")).toContainText("Created");

    // Create a second relationship through the real dialog. The inspector is a
    // table-width drawer at this viewport, so close it before using the header action.
    await page.getByRole("button", { name: "Hide inspector" }).click();
    await expect(page.getByTestId("inspector-panel")).toHaveCount(0);
    await page.getByRole("button", { name: "New relationship" }).click();
    const relationshipDialog = page.getByRole("dialog", { name: "New relationship" });
    await expect(relationshipDialog).toBeVisible();
    await relationshipDialog
      .getByRole("combobox", { name: "Source entity" })
      .selectOption(`character:${seed.characters[0].id}`);
    await relationshipDialog
      .getByRole("combobox", { name: "Target entity" })
      .selectOption(`character:${seed.characters[1].id}`);
    await relationshipDialog
      .getByRole("combobox", { name: "Relationship type" })
      .selectOption("rival");
    await relationshipDialog.getByRole("button", { name: "Create relationship" }).click();
    await expect(relationshipDialog).toBeHidden();
    await expect(page.locator(".toast-region")).toContainText("Relationship created");
    await expect(
      page.getByRole("img", { name: "Relationship graph with 4 entities and 2 connections" }),
    ).toBeVisible();
    await expect(page.getByRole("row", { name: /rival/ })).toBeVisible();

    // Search filters relationships and can be cleared.
    const relationships = page.getByTestId("observatory-relationships");
    await relationships
      .getByRole("searchbox", { name: "Search relationships" })
      .fill("no-such-relation");
    await expect(relationships.getByText("No relationships match this filter.")).toBeVisible();
    await relationships.getByRole("button", { name: "Clear search relationships" }).click();
    await expect(page.getByRole("row", { name: /rival/ })).toBeVisible();

    // --- Timeline -----------------------------------------------------------
    await contextNav(page, "Observatory")
      .getByRole("link", { name: "Timeline", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/observatory\/timeline$/);
    await expect(page.getByTestId("observatory-timeline")).toBeVisible();
    const timelineItems = page.locator(".timeline-item");
    await expect(timelineItems.first()).toBeVisible();
    expect(await timelineItems.count()).toBeGreaterThan(2);
    await timelineItems.first().click();
    await expect(page.getByTestId("inspector-content")).toContainText("Event ID");
    const timeline = page.getByTestId("observatory-timeline");
    await timeline.getByRole("searchbox", { name: "Search timeline" }).fill("zzzz-no-event");
    await expect(timeline.getByText("No timeline entries match this filter.")).toBeVisible();
    await timeline.getByRole("button", { name: "Clear search timeline" }).click();
    await expect(timelineItems.first()).toBeVisible();

    // --- Events -------------------------------------------------------------
    await contextNav(page, "Observatory")
      .getByRole("link", { name: "Events", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/observatory\/events$/);
    const eventsSection = page.getByTestId("observatory-events");
    await expect(eventsSection).toBeVisible();
    const worldCreatedRow = eventsSection.getByRole("row", { name: /world\.created/ }).first();
    await expect(worldCreatedRow).toBeVisible();
    await worldCreatedRow.click();
    await expect(
      page.getByTestId("inspector-panel").getByRole("heading", { name: "world.created", level: 2 }),
    ).toBeVisible();
    await expect(page.getByTestId("inspector-content")).toContainText("Event ID");

    // --- Analysis -----------------------------------------------------------
    await contextNav(page, "Observatory")
      .getByRole("link", { name: "Analysis", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/observatory\/analysis$/);
    const analysis = page.getByTestId("observatory-analysis");
    await expect(analysis).toBeVisible();
    await expect(analysis.getByText("Derived, partial dataset")).toBeVisible();
    const counts = analysis.getByRole("region", { name: "Collection counts" });
    await expect(counts.locator(".stat-block").filter({ hasText: "Characters" })).toContainText(
      "2",
    );
    await expect(counts.locator(".stat-block").filter({ hasText: "Locations" })).toContainText("2");
    await expect(counts.locator(".stat-block").filter({ hasText: "Stories" })).toContainText("1");
    await expect(counts.locator(".stat-block").filter({ hasText: "Relationships" })).toContainText(
      "2",
    );
    await expect(counts.locator(".stat-block").filter({ hasText: "Sessions" })).toContainText("1");
    await expect(counts.locator(".stat-block").filter({ hasText: "Events" })).not.toContainText(
      /^0$/,
    );
    await expect(analysis).toContainText("active");
    await expect(analysis).toContainText("watchful");

    // --- Simulations (read-only view) ---------------------------------------
    await contextNav(page, "Observatory")
      .getByRole("link", { name: "Simulations", exact: true })
      .click();
    await expect(page).toHaveURL(/#\/observatory\/simulations$/);
    const simulations = page.getByTestId("observatory-simulations");
    await expect(simulations).toBeVisible();
    const sessionRow = simulations.getByRole("row", {
      name: new RegExp(seed.sessionId.slice(0, 8)),
    });
    await expect(sessionRow).toContainText("Created");
    await sessionRow.click();
    await expect(page.getByTestId("inspector-content")).toContainText(
      "Lifecycle commands and interactions run from Archive → Sessions.",
    );
    // Read-only: no lifecycle controls live in Observatory.
    await expect(page.getByRole("button", { name: "Start", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Send interaction" })).toHaveCount(0);

    // Activity panel opens with real events and closes with Escape.
    await page.getByRole("button", { name: "Show activity" }).click();
    await expect(page.getByTestId("activity-panel")).toBeVisible();
    await expect(
      page.getByTestId("activity-panel").locator(".event-feed__item").first(),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("activity-panel")).toHaveCount(0);
    await expect(page.getByTestId("inspector-panel")).toHaveCount(0);

    await expectNoHorizontalOverflow(page);
  });
});

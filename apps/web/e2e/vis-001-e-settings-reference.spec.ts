import { expect, test } from "@playwright/test";
import { seedWorld } from "./helpers";

const PREFERENCES_KEY = "narrative.vis001.preferences.v1";
const CONTEXT_KEY = "narrative.vis001.context.v1";

test.describe("VIS-001 Settings, preferences and live component reference", () => {
  test("applies density, appearance, navigation and accessibility preferences and persists them", async ({
    page,
    request,
  }) => {
    const seed = await seedWorld(request, "Settings");

    await page.goto("/#/settings/density");
    await expect(page.getByTestId("settings-view")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Density", level: 1 })).toBeVisible();

    await page.getByTestId("density-studio-compact").click();
    await page.getByTestId("density-observatory-spacious").click();
    await page.getByTestId("density-archive-compact").click();
    await expect(page.getByTestId("density-studio-compact")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("density-observatory-spacious")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("density-archive-compact")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Studio uses its own compact density token set.
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    const studioLayout = page.locator(".env-layout");
    await expect(studioLayout).toHaveAttribute("data-density", "compact");
    expect(
      await studioLayout.evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--control-height").trim(),
      ),
    ).toBe("30px");
    await page.getByLabel("Workspace world").selectOption(seed.world.id);
    await expect(page.getByTestId("selected-world-id")).toHaveText(seed.world.id);

    // Observatory uses spacious independently of Studio.
    await page.goto("/#/observatory/relationships");
    await expect(page.getByTestId("observatory-view")).toBeVisible();
    const observatoryLayout = page.locator(".env-layout");
    await expect(observatoryLayout).toHaveAttribute("data-density", "spacious");
    expect(
      await observatoryLayout.evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--control-height").trim(),
      ),
    ).toBe("42px");

    // Archive uses compact.
    await page.goto("/#/archive/library");
    await expect(page.getByTestId("archive-view")).toBeVisible();
    const archiveLayout = page.locator(".env-layout");
    await expect(archiveLayout).toHaveAttribute("data-density", "compact");

    // Appearance text scale.
    await page.goto("/#/settings/appearance");
    await expect(page.getByRole("heading", { name: "Appearance", level: 1 })).toBeVisible();
    await expect(page.getByText("obsidian", { exact: true })).toBeVisible();
    await expect(page.getByText("#0B0A12", { exact: true })).toBeVisible();
    await expect(page.getByText("terracotta", { exact: true })).toBeVisible();
    await expect(page.getByText("#FB7185", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Font binaries are not bundled in this build", { exact: false }),
    ).toBeVisible();
    await page.getByTestId("text-scale-large").click();
    await expect(page.locator(".app")).toHaveAttribute("data-text-scale", "large");

    // Navigation rail style.
    await page.goto("/#/settings/navigation");
    await expect(page.getByRole("heading", { name: "Navigation", level: 1 })).toBeVisible();
    await page.getByTestId("nav-style-compact").click();
    await expect(page.locator(".app")).toHaveAttribute("data-nav", "compact");
    const compactWidth = await page
      .locator(".global-nav")
      .evaluate((element) => element.getBoundingClientRect().width);
    expect(compactWidth).toBeLessThan(100);

    // Accessibility motion and focus indicator.
    await page.goto("/#/settings/accessibility");
    await expect(page.getByRole("heading", { name: "Accessibility", level: 1 })).toBeVisible();
    await page.getByTestId("motion-reduced").click();
    await expect(page.locator(".app")).toHaveAttribute("data-motion", "reduced");
    await page.getByRole("checkbox", { name: /Stronger focus indicator/ }).check();
    await expect(page.locator(".app")).toHaveAttribute("data-focus", "strong");

    // Preferences and context are persisted under the documented keys.
    const stored = await page.evaluate(
      ({ prefsKey, contextKey }: { prefsKey: string; contextKey: string }) => ({
        preferences: JSON.parse(localStorage.getItem(prefsKey) ?? "null") as unknown,
        context: JSON.parse(localStorage.getItem(contextKey) ?? "null") as unknown,
      }),
      { prefsKey: PREFERENCES_KEY, contextKey: CONTEXT_KEY },
    );
    expect(stored.preferences).toMatchObject({
      density: { studio: "compact", observatory: "spacious", archive: "compact" },
      appearance: { textScale: "large" },
      navigation: { style: "compact" },
      accessibility: { motion: "reduced", strongFocus: true },
    });
    expect(stored.context).toMatchObject({ worldId: seed.world.id });

    // A full reload restores both preferences and the selected world.
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    const app = page.locator(".app");
    await expect(app).toHaveAttribute("data-nav", "compact");
    await expect(app).toHaveAttribute("data-text-scale", "large");
    await expect(app).toHaveAttribute("data-motion", "reduced");
    await expect(app).toHaveAttribute("data-focus", "strong");
    await expect(page.locator(".env-layout")).toHaveAttribute("data-density", "compact");
    await expect(page.getByTestId("selected-world-id")).toHaveText(seed.world.id);
    await expect(page.getByLabel("Workspace world")).toHaveValue(seed.world.id);
  });

  test("restores the last environment on launch, clears world context and resets preferences", async ({
    page,
    request,
  }) => {
    const seed = await seedWorld(request, "Workspace");

    await page.goto("/#/settings/workspace");
    await expect(page.getByRole("heading", { name: "Workspace", level: 1 })).toBeVisible();
    const restore = page.getByRole("checkbox", { name: /Restore last environment on launch/ });
    await expect(restore).not.toBeChecked();

    const worldSetting = page.getByRole("combobox", { name: "Workspace world setting" });
    await expect(worldSetting).toBeEnabled();
    await worldSetting.selectOption(seed.world.id);
    await expect(page.getByTestId("selected-world-id")).toHaveText(seed.world.id);
    await expect(page.getByText(seed.world.name, { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Selected", { exact: true })).toBeVisible();

    await restore.check();
    await expect(restore).toBeChecked();

    // Visit a section in Studio so it becomes the last environment/section.
    await page.goto("/#/studio/characters");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(page.getByTestId("selected-world-id")).toHaveText(seed.world.id);

    // Launching without any route restores Studio → Characters when enabled.
    await page.goto("/");
    await expect(page).toHaveURL(/#\/studio\/characters$/);
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(page.getByTestId("selected-world-id")).toHaveText(seed.world.id);

    // Clear world context from Settings; sections that require a world show the honest prompt.
    await page.goto("/#/settings/workspace");
    await page.getByRole("button", { name: "Clear world context" }).click();
    await expect(page.locator(".toast-region")).toContainText("World context cleared");
    await expect(page.getByTestId("selected-world-id")).toHaveText("none");

    await page.goto("/#/studio/characters");
    await expect(page.getByRole("heading", { name: "No world selected" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Open Studio . Worlds/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Workspace settings" })).toBeVisible();

    // Reset returns preferences, world context and restore behavior to defaults.
    await page.goto("/#/settings/workspace");
    await page.getByRole("button", { name: "Reset preferences to defaults" }).click();
    await expect(page.locator(".toast-region")).toContainText("Preferences reset");
    const app = page.locator(".app");
    await expect(app).not.toHaveAttribute("data-motion", "reduced");
    await expect(app).not.toHaveAttribute("data-focus", "strong");
    await expect(app).toHaveAttribute("data-nav", "adaptive");
    await expect(app).toHaveAttribute("data-text-scale", "standard");
    await expect(page.getByTestId("selected-world-id")).toHaveText("none");
    // Reset returns every preference to its default, including the default
    // Spanish interface language.
    await expect(page.locator(".app")).toHaveAttribute("lang", "es");
    await expect(
      page.getByRole("checkbox", { name: /Restaurar el último entorno al iniciar/ }),
    ).not.toBeChecked();

    // With restore off, a raw launch opens Home again.
    await page.goto("/");
    await expect(page.getByTestId("home-view")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Narrative Platform", level: 1 })).toBeVisible();
  });

  test("component reference renders every real component and supports live interactions", async ({
    page,
  }) => {
    const mutations: string[] = [];
    page.on("request", (request) => {
      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) {
        mutations.push(`${request.method()} ${request.url()}`);
      }
    });

    await page.goto("/#/settings/reference");
    await expect(
      page.getByRole("heading", { name: "Component reference", level: 1 }),
    ).toBeVisible();

    const blockTitles = [
      "Button",
      "IconButton",
      "Tooltip",
      "Badge",
      "Tabs",
      "SearchField",
      "ContextMenu",
      "Dialog",
      "Toast",
      "Breadcrumbs",
      "DataTable",
      "EmptyState",
      "LoadingState",
      "ErrorState",
      "InspectorPanel & ActivityPanel",
    ];
    await expect(page.locator(".reference-block")).toHaveCount(blockTitles.length);
    for (const title of blockTitles) {
      await expect(
        page
          .locator(".reference-block__title")
          .filter({ hasText: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }),
      ).toBeVisible();
    }

    // Tooltip on focus for an icon-only control.
    const refresh = page
      .getByTestId("reference-icon-button")
      .getByRole("button", { name: "Refresh workspace" });
    await refresh.focus();
    const refreshTooltip = page
      .getByTestId("reference-icon-button")
      .getByRole("tooltip")
      .filter({ hasText: "Refresh workspace" });
    await expect(refreshTooltip).toBeVisible();
    await refresh.blur();
    await expect(refreshTooltip).toBeHidden();

    // Tabs roving focus and arrow navigation.
    const tablist = page.getByRole("tablist", { name: "Reference tabs" });
    const overviewTab = tablist.getByRole("tab", { name: "Overview" });
    const metadataTab = tablist.getByRole("tab", { name: "Metadata" });
    await overviewTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(metadataTab).toBeFocused();
    await expect(metadataTab).toHaveAttribute("aria-selected", "true");
    await expect(overviewTab).toHaveAttribute("tabindex", "-1");
    await expect(page.getByRole("tabpanel")).toContainText("Selected panel: Metadata");
    await page.keyboard.press("ArrowLeft");
    await expect(overviewTab).toBeFocused();
    await expect(overviewTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toContainText("Selected panel: Overview");

    // Context menu keyboard: opens focused, Escape closes and restores focus.
    const menuTrigger = page.getByRole("button", { name: "Open context menu" });
    await menuTrigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu", { name: "Reference actions" });
    await expect(menu).toBeVisible();
    const sendToast = menu.getByRole("menuitem", { name: "Send reference toast" });
    await expect(sendToast).toBeFocused();
    await expect(menu.getByRole("menuitem", { name: "Disabled action" })).toBeDisabled();
    await page.keyboard.press("ArrowDown");
    await expect(sendToast).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(menuTrigger).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(sendToast).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(menu).toBeHidden();
    await expect(menuTrigger).toBeFocused();
    await expect(page.locator(".toast-region")).toContainText("Context action selected");

    // Toast tones notify from the live reference.
    await page.getByTestId("reference-toast").getByRole("button", { name: "Error" }).click();
    await expect(page.locator(".toast-region")).toContainText("Reference error");

    // Dialog focus trap, Escape close and focus restore.
    const openDialog = page.getByRole("button", { name: "Open dialog" });
    await openDialog.click();
    const dialog = page.getByRole("dialog", { name: "Reference dialog" });
    await expect(dialog).toBeVisible();
    const closeDialog = dialog.getByRole("button", { name: "Close dialog" });
    const confirm = dialog.getByRole("button", { name: "Confirm" });
    await expect(closeDialog).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(confirm).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(closeDialog).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(openDialog).toBeFocused();

    // SearchField label, description, clear control and announced value.
    const search = page.getByRole("searchbox", { name: "Search reference records" });
    await search.fill("tide");
    await expect(page.getByText("Current value: “tide”")).toBeVisible();
    const clearSearch = page.getByRole("button", { name: "Clear search reference records" });
    await expect(clearSearch).toBeVisible();
    await clearSearch.click();
    await expect(search).toHaveValue("");
    await expect(page.getByText("Current value: empty")).toBeVisible();

    // DataTable filtering, row activation and fixture selection.
    const filter = page.getByRole("searchbox", { name: "Filter fixture table" });
    const maraRow = page.getByRole("row", { name: /Reference fixture — Mara Venn/ });
    const asterRow = page.getByRole("row", { name: /Reference fixture — Aster Reach/ });
    await filter.fill("Mara");
    await expect(maraRow).toBeVisible();
    await expect(asterRow).toHaveCount(0);
    await maraRow.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("fixture-selection")).toHaveText("Active fixture: fixture-2");
    await page.keyboard.press(" ");
    await expect(page.getByTestId("fixture-selection")).toHaveText("Active fixture: fixture-2");
    await filter.fill("");
    await expect(page.getByRole("row")).toHaveCount(4);

    // Inspector/activity reference panels toggle independently.
    await expect(page.getByRole("heading", { name: "Inspector fixture" })).toBeVisible();
    await page.getByRole("button", { name: "Hide inspector example" }).click();
    await expect(page.getByRole("heading", { name: "Inspector fixture" })).toBeHidden();
    await page.getByRole("button", { name: "Show inspector example" }).click();
    await expect(page.getByRole("heading", { name: "Inspector fixture" })).toBeVisible();
    await page.getByRole("button", { name: "Hide activity example" }).click();
    await expect(page.getByRole("heading", { name: "Activity fixture" })).toBeHidden();
    await page.getByRole("button", { name: "Show activity example" }).click();
    await expect(page.getByRole("heading", { name: "Activity fixture" })).toBeVisible();

    // The reference is display-only: nothing is written to the platform API.
    expect(mutations).toEqual([]);
  });
});

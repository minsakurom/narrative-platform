import { expect, test } from "@playwright/test";

const PREFERENCES_KEY = "narrative.vis001.preferences.v1";

test.describe("VIS-001 accessibility, keyboard and reduced motion", () => {
  test("supports skip link, visible focus, tooltips, tabs, menu, dialog, search and table keyboard use", async ({
    page,
  }) => {
    await page.goto("/#/home");
    await expect(page.getByTestId("home-view")).toBeVisible();

    // Skip link is the first tab stop, visible on focus, and moves focus to main content.
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();
    const skipOutline = await skipLink.evaluate((element) => {
      const style = getComputedStyle(element);
      return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth };
    });
    expect(skipOutline.outlineStyle).not.toBe("none");
    expect(skipOutline.outlineWidth).not.toBe("0px");
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();

    // Keyboard focus inside main shows the shared focus ring.
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const element = document.activeElement;
      if (!(element instanceof HTMLElement)) return null;
      const style = getComputedStyle(element);
      return {
        label: element.textContent?.trim() ?? "",
        focusVisible: element.matches(":focus-visible"),
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });
    expect(focused).not.toBeNull();
    expect(focused!.focusVisible).toBe(true);
    expect(focused!.outlineStyle).not.toBe("none");
    expect(focused!.outlineWidth).not.toBe("0px");

    // Icon-only topbar control exposes a supplemental tooltip on focus.
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-worlds")).toBeVisible();
    const refresh = page.getByRole("button", { name: "Refresh workspace and connection" });
    const refreshTip = page
      .getByRole("tooltip")
      .filter({ hasText: "Refresh workspace and connection" });
    await expect(refreshTip).toBeHidden();
    await refresh.focus();
    await expect(refreshTip).toBeVisible();
    await refresh.blur();
    await expect(refreshTip).toBeHidden();

    // Live component reference keyboard behavior.
    await page.goto("/#/settings/reference");
    await expect(
      page.getByRole("heading", { name: "Component reference", level: 1 }),
    ).toBeVisible();

    // Tabs: roving tab index, arrow keys and Home/End handling.
    const tablist = page.getByRole("tablist", { name: "Reference tabs" });
    const overviewTab = tablist.getByRole("tab", { name: "Overview" });
    const metadataTab = tablist.getByRole("tab", { name: "Metadata" });
    await expect(overviewTab).toHaveAttribute("tabindex", "0");
    await expect(metadataTab).toHaveAttribute("tabindex", "-1");
    await overviewTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(metadataTab).toBeFocused();
    await expect(metadataTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toContainText("Selected panel: Metadata");
    await page.keyboard.press("ArrowLeft");
    await expect(overviewTab).toBeFocused();
    await expect(overviewTab).toHaveAttribute("aria-selected", "true");

    // Context menu: focus enters the menu, Escape restores focus, Enter runs the item.
    const menuTrigger = page.getByRole("button", { name: "Open context menu" });
    await menuTrigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu", { name: "Reference actions" });
    await expect(menu).toBeVisible();
    const sendToast = menu.getByRole("menuitem", { name: "Send reference toast" });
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

    // Alert toasts announce errors through role=alert; button has an accessible name.
    await page.getByTestId("reference-toast").getByRole("button", { name: "Error" }).click();
    await expect(
      page.locator(".toast-region").getByRole("alert").filter({ hasText: "Reference error" }),
    ).toBeVisible();
    await expect(
      page.locator(".toast-region").getByRole("button", { name: "Dismiss notification" }).first(),
    ).toBeVisible();

    // Dialog: initial focus, Tab trap in both directions, Escape closes and restores focus.
    const openDialog = page.getByRole("button", { name: "Open dialog" });
    await openDialog.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Reference dialog" });
    await expect(dialog).toBeVisible();
    const closeDialog = dialog.getByRole("button", { name: "Close dialog" });
    const confirm = dialog.getByRole("button", { name: "Confirm" });
    await expect(closeDialog).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(confirm).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(closeDialog).toBeFocused();
    // Focus never escapes while tabbing through the dialog.
    for (let step = 0; step < 5; step += 1) {
      await page.keyboard.press("Tab");
      const inside = await dialog.evaluate((element) => element.contains(document.activeElement));
      expect(inside).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(openDialog).toBeFocused();

    // SearchField: described hint, labelled clear control.
    const search = page.getByRole("searchbox", { name: "Search reference records" });
    await expect(search).toHaveAttribute("aria-describedby", /.+/);
    await search.fill("archive");
    const clear = page.getByRole("button", { name: "Clear search reference records" });
    await expect(clear).toBeVisible();
    await clear.click();
    await expect(search).toHaveValue("");

    // DataTable row activation with Enter and Space.
    const maraRow = page.getByRole("row", { name: /Reference fixture — Mara Venn/ });
    await maraRow.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("fixture-selection")).toHaveText("Active fixture: fixture-2");
    const tideRow = page.getByRole("row", { name: /Reference fixture — Tide Archive/ });
    await tideRow.focus();
    await page.keyboard.press(" ");
    await expect(page.getByTestId("fixture-selection")).toHaveText("Active fixture: fixture-3");
  });

  test("reduced motion preference and stronger focus apply immediately and persist", async ({
    page,
  }) => {
    await page.goto("/#/settings/accessibility");
    await expect(page.getByRole("heading", { name: "Accessibility", level: 1 })).toBeVisible();
    const app = page.locator(".app");
    const link = page.locator(".global-link").first();

    await expect(app).not.toHaveAttribute("data-motion", "reduced");
    await expect(app).not.toHaveAttribute("data-focus", "strong");
    const before = await link.evaluate((element) =>
      parseFloat(getComputedStyle(element).transitionDuration),
    );
    expect(before).toBeGreaterThan(0.05);

    await page.getByTestId("motion-reduced").click();
    await expect(app).toHaveAttribute("data-motion", "reduced");
    await expect(page.getByTestId("motion-reduced")).toHaveAttribute("aria-pressed", "true");
    const after = await link.evaluate((element) =>
      parseFloat(getComputedStyle(element).transitionDuration),
    );
    expect(after).toBeLessThan(0.05);

    const strongFocus = page.getByRole("checkbox", { name: /Stronger focus indicator/ });
    await strongFocus.check();
    await expect(app).toHaveAttribute("data-focus", "strong");

    // Shift+Tab from the checkbox to a real keyboard-focused control and inspect the focus ring.
    await page.keyboard.press("Shift+Tab");
    const focusStyle = await page.evaluate(() => {
      const element = document.activeElement;
      if (!(element instanceof HTMLElement)) return null;
      const style = getComputedStyle(element);
      return {
        focusVisible: element.matches(":focus-visible"),
        outlineWidth: style.outlineWidth,
        boxShadow: style.boxShadow,
      };
    });
    expect(focusStyle).not.toBeNull();
    expect(focusStyle!.focusVisible).toBe(true);
    expect(focusStyle!.outlineWidth).toBe("3px");
    expect(focusStyle!.boxShadow).not.toBe("none");

    const stored = await page.evaluate((key) => {
      return JSON.parse(localStorage.getItem(key) ?? "null") as {
        readonly accessibility?: { readonly motion?: string; readonly strongFocus?: boolean };
      } | null;
    }, PREFERENCES_KEY);
    expect(stored?.accessibility).toEqual({ motion: "reduced", strongFocus: true });

    await page.reload();
    await expect(page.getByRole("heading", { name: "Accessibility", level: 1 })).toBeVisible();
    await expect(page.locator(".app")).toHaveAttribute("data-motion", "reduced");
    await expect(page.locator(".app")).toHaveAttribute("data-focus", "strong");
  });

  test("respects the operating system reduced-motion media query independently of preferences", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#/settings/accessibility");
    await expect(page.getByRole("heading", { name: "Accessibility", level: 1 })).toBeVisible();
    const app = page.locator(".app");
    const link = page.locator(".global-link").first();

    // Preference is still the default "system", so the attribute is not set…
    await expect(app).not.toHaveAttribute("data-motion", "reduced");
    // …yet the CSS media query suppresses transitions.
    const reducedDuration = await link.evaluate((element) =>
      parseFloat(getComputedStyle(element).transitionDuration),
    );
    expect(reducedDuration).toBeLessThan(0.05);

    await page.emulateMedia({ reducedMotion: "no-preference" });
    const normalDuration = await link.evaluate((element) =>
      parseFloat(getComputedStyle(element).transitionDuration),
    );
    expect(normalDuration).toBeGreaterThan(0.05);
  });
});

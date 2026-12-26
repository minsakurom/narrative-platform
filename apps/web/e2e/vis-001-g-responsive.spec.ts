import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, globalNav, seedWorld, selectWorkspaceWorld } from "./helpers";

const VIEWPORTS = [
  { name: "wide", width: 1440, height: 900 },
  { name: "intermediate", width: 1100, height: 800 },
  { name: "narrow", width: 820, height: 900 },
  { name: "very-narrow", width: 620, height: 800 },
  { name: "phone", width: 390, height: 844 },
] as const;

const ROUTES = [
  { hash: "#/home", testId: "home-view" },
  { hash: "#/studio/worlds", testId: "studio-worlds" },
  { hash: "#/observatory/relationships", testId: "observatory-relationships" },
  { hash: "#/archive/library", testId: "archive-library" },
  { hash: "#/settings/appearance", testId: "settings-view" },
  { hash: "#/settings/reference", testId: "settings-view" },
] as const;

test.describe("VIS-001 responsive layout and adaptive shell", () => {
  test("adapts from wide to phone widths with no horizontal overflow and correct navigation mode", async ({
    page,
    request,
  }) => {
    test.setTimeout(150_000);
    const seed = await seedWorld(request, "Responsive");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await selectWorkspaceWorld(page, seed.world.id);

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const route of ROUTES) {
        await page.goto(`/${route.hash}`);
        await expect(
          page.getByTestId(route.testId),
          `${route.hash} at ${viewport.width}px`,
        ).toBeVisible();
        // Wait for API-backed views to finish loading before measuring.
        if (route.hash !== "#/settings/reference") {
          await expect(page.locator(".loading-state")).toHaveCount(0);
        }
        await expectNoHorizontalOverflow(page);
      }

      // Global navigation becomes a fixed bottom bar below 900px.
      const navStyle = await page.locator(".global-nav").evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          position: style.position,
          bottom: style.bottom,
          flexDirection: style.flexDirection,
        };
      });
      if (viewport.width < 900) {
        expect(navStyle.position, `bottom nav at ${viewport.width}px`).toBe("fixed");
        expect(navStyle.flexDirection).toBe("row");
        for (const label of ["Home", "Studio", "Observatory", "Archive", "Settings"]) {
          await expect(
            globalNav(page).getByRole("link", { name: label, exact: true }),
            `${label} visible at ${viewport.width}px`,
          ).toBeVisible();
        }
        // The bottom bar must stay inside the viewport.
        const navBox = await page.locator(".global-nav").boundingBox();
        expect(navBox).not.toBeNull();
        expect(navBox!.x).toBeGreaterThanOrEqual(-1);
        expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(viewport.width + 1);
      } else {
        expect(navStyle.position, `side rail at ${viewport.width}px`).not.toBe("fixed");
      }

      // Contextual navigation remains reachable at every width.
      await page.goto("/#/studio/worlds");
      await expect(page.getByTestId("studio-view")).toBeVisible();
      await expect(
        page
          .getByRole("navigation", { name: "Studio sections" })
          .getByRole("link", { name: "Worlds" }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
  });

  test("docks panels on wide screens and uses Escape-closable overlay drawers below 1440px", async ({
    page,
    request,
  }) => {
    const seed = await seedWorld(request, "Panels");
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await selectWorkspaceWorld(page, seed.world.id);

    await page.getByRole("button", { name: "Show inspector" }).click();
    const layout = page.locator(".env-layout");
    const inspector = page.locator(".inspector-panel");
    await expect(layout).toHaveAttribute("data-inspector", "true");
    await expect(inspector).toBeVisible();
    const dockedPosition = await inspector.evaluate(
      (element) => getComputedStyle(element).position,
    );
    expect(dockedPosition).toBe("static");
    // Docked inspector is a grid column beside the main region, not covering it.
    const mainBox = await page.locator(".env-main").boundingBox();
    const inspectorBox = await inspector.boundingBox();
    expect(mainBox).not.toBeNull();
    expect(inspectorBox).not.toBeNull();
    expect(inspectorBox!.x).toBeGreaterThanOrEqual(mainBox!.x + mainBox!.width - 1);
    await expectNoHorizontalOverflow(page);

    // Below 1440px the same open panel becomes an overlay drawer inside the viewport.
    await page.setViewportSize({ width: 1100, height: 800 });
    await expect(inspector).toBeVisible();
    const drawerPosition = await inspector.evaluate(
      (element) => getComputedStyle(element).position,
    );
    expect(drawerPosition).toBe("absolute");
    const drawerBox = await inspector.boundingBox();
    expect(drawerBox).not.toBeNull();
    expect(drawerBox!.x).toBeGreaterThanOrEqual(0);
    expect(drawerBox!.x + drawerBox!.width).toBeLessThanOrEqual(1101);
    await expectNoHorizontalOverflow(page);

    // Panel state survives a reload at the narrower viewport.
    await page.reload();
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expect(inspector).toBeVisible();
    await expect(layout).toHaveAttribute("data-inspector", "true");

    // Escape closes environment panels unless a dialog or menu is open.
    await page.keyboard.press("Escape");
    await expect(layout).not.toHaveAttribute("data-inspector", "true");
    await expect(page.locator(".inspector-panel")).toHaveCount(0);

    // Activity drawer also stays inside the viewport without page overflow.
    await page.getByRole("button", { name: "Show activity" }).click();
    const activity = page.locator(".activity-panel");
    await expect(activity).toBeVisible();
    expect(await activity.evaluate((element) => getComputedStyle(element).position)).toBe(
      "absolute",
    );
    const activityBox = await activity.boundingBox();
    expect(activityBox).not.toBeNull();
    expect(activityBox!.x + activityBox!.width).toBeLessThanOrEqual(1101);
    await expectNoHorizontalOverflow(page);
    await page.keyboard.press("Escape");
    await expect(page.locator(".activity-panel")).toHaveCount(0);
  });
});

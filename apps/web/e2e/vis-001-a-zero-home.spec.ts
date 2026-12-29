import { expect, test } from "@playwright/test";
import { API_BASE, expectNoHorizontalOverflow, globalNav } from "./helpers";

test.describe("VIS-001 Home and shell zero state", () => {
  test("shows a real, deliberate zero state before any records exist", async ({
    page,
    request,
  }) => {
    // Precondition: the in-memory backend starts empty and no earlier spec seeds it.
    const worldsResponse = await request.get(`${API_BASE}/worlds?limit=100`);
    expect(worldsResponse.ok()).toBeTruthy();
    expect(((await worldsResponse.json()) as { total: number }).total).toBe(0);
    const eventsResponse = await request.get(`${API_BASE}/events?limit=1`);
    expect(eventsResponse.ok()).toBeTruthy();
    expect(((await eventsResponse.json()) as { total: number }).total).toBe(0);

    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Narrative Platform", level: 1 })).toBeVisible();
    await expect(page.getByTestId("connection-status")).toHaveText("Connected");
    await expect(page.getByTestId("health-version")).toHaveText(/^\d+\.\d+\.\d+$/);
    await expect(page.getByTestId("backend-url")).toHaveText("http://127.0.0.1:3100");

    // Shared shell: global navigation with every environment and legacy routes.
    const nav = globalNav(page);
    await expect(nav.getByRole("link")).toHaveText([
      "Home",
      "Studio",
      "Characters",
      "Observatory",
      "Archive",
      "Settings",
    ]);
    await expect(nav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("link", { name: "Overview", exact: true })).toHaveAttribute(
      "href",
      "#/overview",
    );
    await expect(page.getByRole("link", { name: "System", exact: true })).toHaveAttribute(
      "href",
      "#/system",
    );

    // Three environment entry cards exist without fabricated content.
    const view = page.getByTestId("home-view");
    for (const label of ["Studio", "Observatory", "Archive"]) {
      await expect(view.getByRole("heading", { name: label, level: 3 })).toBeVisible();
    }

    // Deliberate zero state for worlds, activity and sessions.
    await expect(view.getByRole("heading", { name: "No worlds yet" })).toBeVisible();
    await expect(view.getByText("Nothing is pre-filled")).toBeVisible();
    await expect(
      view.getByText("No events recorded yet. Runtime and creation operations will appear here."),
    ).toBeVisible();
    await expect(
      view.getByText("No sessions yet. Sessions are created from the Archive"),
    ).toBeVisible();
    await expect(view.getByText("0 worlds · 0 universes")).toBeVisible();
    await expect(view.getByRole("heading", { name: /Continue working in/ })).toHaveCount(0);
    await expect(view.locator(".world-card")).toHaveCount(0);
    await expect(view.locator(".event-feed__item")).toHaveCount(0);

    // World context starts empty; Home does not show an environment world selector.
    await expect(page.getByLabel("Workspace world")).toHaveCount(0);
    await expect(page.getByTestId("selected-world-id")).toHaveText("none");
    await expect(page.getByTestId("topbar-context")).toHaveText("Entry experience");

    // Studio asks for a world instead of inventing one.
    await nav.getByRole("link", { name: "Studio", exact: true }).click();
    await expect(page).toHaveURL(/#\/studio\/worlds$/);
    await expect(page.getByTestId("studio-worlds")).toBeVisible();
    await expect(page.getByRole("heading", { name: "No universe yet" })).toBeVisible();
    await expect(page.getByRole("button", { name: "New world" })).toBeDisabled();
    const worldSelect = page.getByLabel("Workspace world");
    await expect(worldSelect).toBeDisabled();
    await expect(worldSelect.locator("option")).toHaveText(["No worlds yet"]);

    // Archive works globally without a world, and versions/events are honestly empty.
    await nav.getByRole("link", { name: "Archive", exact: true }).click();
    await expect(page).toHaveURL(/#\/archive\/library$/);
    await expect(page.getByRole("heading", { name: "The catalog is empty" })).toBeVisible();
    await page.getByRole("link", { name: "Event history", exact: true }).click();
    await expect(page.getByRole("heading", { name: "No events stored" })).toBeVisible();
    await page.getByRole("link", { name: "Versions", exact: true }).click();
    await expect(page.getByRole("heading", { name: "No stored records" })).toBeVisible();
    await page.getByRole("link", { name: "Sessions", exact: true }).click();
    await expect(page.getByRole("heading", { name: "No sessions yet" })).toBeVisible();
    await expect(page.getByText("No world selected", { exact: true })).toBeVisible();

    await expectNoHorizontalOverflow(page);
  });
});

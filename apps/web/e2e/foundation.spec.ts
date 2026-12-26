import { expect, test } from "@playwright/test";

test.describe("Narrative Platform web foundation", () => {
  test("shows identity, backend connection, system information and working navigation", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Narrative Platform", level: 1 })).toBeVisible();
    await expect(page.getByTestId("connection-status")).toHaveText("Connected");
    await expect(page.getByTestId("health-version")).toHaveText(/^\d+\.\d+\.\d+$/);
    await expect(page.getByTestId("backend-url")).toHaveText("http://127.0.0.1:3100");

    await page.getByRole("link", { name: "System" }).click();
    await expect(page).toHaveURL(/#\/system$/);
    await expect(page.getByTestId("system-info")).toBeVisible();
    await expect(page.getByTestId("system-runtime")).toContainText(/^v\d+\.\d+\.\d+/);
    await expect(page.getByTestId("system-environment")).toHaveText("production");
    await expect(page.getByTestId("capability-list")).toContainText("Versioned REST API");
    await expect(page.getByTestId("capability-list")).toContainText("Realtime channels");

    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page).toHaveURL(/#\/overview$/);
    await expect(page.getByTestId("health-status")).toHaveText("ok");
  });

  test("shows a real error state when the backend is unreachable and recovers on retry", async ({
    page,
  }) => {
    await page.route("http://127.0.0.1:3100/health", (route) => route.abort("failed"));
    await page.goto("/");

    await expect(page.getByTestId("connection-status")).toHaveText("Unavailable");
    await expect(page.getByTestId("connection-error")).toBeVisible();
    await expect(page.getByTestId("connection-error")).toContainText("network");

    await page.unroute("http://127.0.0.1:3100/health");
    await page.getByRole("button", { name: "Retry connection" }).click();

    await expect(page.getByTestId("connection-status")).toHaveText("Connected");
    await expect(page.getByTestId("health-version")).toHaveText(/^\d+\.\d+\.\d+$/);
  });
});

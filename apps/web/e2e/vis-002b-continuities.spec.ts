import { expect, test, type APIRequestContext } from "@playwright/test";
import { API_BASE, seedWorld, selectWorkspaceWorld } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

interface ContinuityListItem {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly memoryPolicy: {
    readonly individualMemory: boolean;
    readonly collectiveMemory: boolean;
    readonly crossConversationRetrieval: boolean;
  };
}

async function listContinuities(
  request: APIRequestContext,
  worldId: string,
): Promise<readonly ContinuityListItem[]> {
  const response = await request.get(
    `${API_BASE}/worlds/${worldId}/continuities?includeArchived=true&limit=100`,
  );
  expect(response.ok()).toBeTruthy();
  const body = (await response.json()) as { readonly items: readonly ContinuityListItem[] };
  return body.items;
}

test.describe("Phase 2.2 Narrative Continuities UI", () => {
  test("creates and forks continuities, saves policies and keeps conversation history across continuity switches", async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const seeded = await seedWorld(request, "C22");

    await page.goto("/#/studio/continuities");
    await selectWorkspaceWorld(page, seeded.world.id);
    await expect(page.getByTestId("studio-continuities")).toBeVisible();
    await expect(page.getByTestId("continuity-reality")).toHaveText("Main reality");

    // Create an experimental branch; it starts isolated.
    await page.getByRole("button", { name: "New continuity" }).click();
    const createDialog = page.getByRole("dialog", { name: "New continuity" });
    await expect(createDialog).toBeVisible();
    await createDialog.locator('input[name="name"]').fill("Mirror Branch");
    await createDialog.locator('select[name="type"]').selectOption("experimental");
    await createDialog.getByRole("button", { name: "Create continuity" }).click();
    await expect(createDialog).toBeHidden();
    await expect(
      page.getByTestId("continuity-option").filter({ hasText: "Mirror Branch" }),
    ).toBeVisible();
    await expect(page.getByTestId("continuity-reality")).toHaveText(
      "Branch reality (experimental)",
    );

    // Select main again and fork it without selecting any snapshot item.
    await page.getByTestId("continuity-option").first().click();
    await expect(page.getByTestId("continuity-reality")).toHaveText("Main reality");
    await page.getByRole("button", { name: "Fork continuity" }).click();
    const forkDialog = page.getByRole("dialog", { name: "Fork continuity" });
    await expect(forkDialog).toBeVisible();
    await forkDialog.locator('input[name="name"]').fill("Forked Echo");
    await forkDialog.getByRole("button", { name: "Create branch" }).click();
    await expect(forkDialog).toBeHidden();
    await expect(page.getByTestId("continuity-reality")).toHaveText("Branch reality (alternate)");
    await expect(page.getByTestId("inherited-empty")).toBeVisible();

    // Toggle collective memory and persist the policy explicitly.
    const collectiveToggle = page.getByLabel("Collective memory");
    await expect(collectiveToggle).not.toBeChecked();
    await collectiveToggle.check();
    const saveMemory = page.getByRole("button", { name: "Save memory policy" });
    await expect(saveMemory).toBeEnabled();
    await saveMemory.click();
    await expect(saveMemory).toBeDisabled();

    await expect
      .poll(async () => {
        const items = await listContinuities(request, seeded.world.id);
        return items.find((item) => item.name === "Forked Echo")?.memoryPolicy.collectiveMemory;
      })
      .toBe(true);
    const continuities = await listContinuities(request, seeded.world.id);
    const mainContinuity = continuities.find((item) => item.type === "main");
    const forkContinuity = continuities.find((item) => item.name === "Forked Echo");
    expect(mainContinuity).toBeDefined();
    expect(forkContinuity).toBeDefined();
    if (mainContinuity === undefined || forkContinuity === undefined) return;

    // Start a conversation inside the fork through the new-conversation dialog.
    await page.goto("/#/studio/conversations");
    await selectWorkspaceWorld(page, seeded.world.id);
    const newDialog = page.getByRole("dialog", { name: "New conversation" });
    await page.getByRole("button", { name: "New conversation" }).first().click();
    await expect(newDialog).toBeVisible();
    await newDialog.locator('select[name="continuityId"]').selectOption(forkContinuity.id);
    await newDialog.locator('input[name="title"]').fill("Echo Scene");
    await newDialog.getByRole("button", { name: "Create conversation" }).click();
    await expect(newDialog).toBeHidden();

    const activeContinuity = page.getByTestId("active-continuity");
    await expect(activeContinuity).toContainText("Forked Echo");
    await expect(activeContinuity).toContainText("Branch reality (alternate)");
    await expect(page.getByTestId("active-continuity-policy")).toContainText("Collective on");

    const composer = page.locator('textarea[name="content"]');
    await composer.fill("A signal from the fork.");
    await composer.press("Enter");
    await expect(page.getByTestId("conversation-message")).toContainText([
      "A signal from the fork.",
    ]);

    // Switching continuity is explicit and never mutates the previous conversation.
    await page.locator('select[name="threadContinuity"]').selectOption(mainContinuity.id);
    const switchedDialog = page.getByRole("dialog", { name: "New conversation" });
    await expect(switchedDialog).toBeVisible();
    await switchedDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(switchedDialog).toBeHidden();

    // Return to all continuities, reopen the original conversation and verify its history.
    await page.getByTestId("continuity-filter").selectOption("all");
    const group = page.getByTestId("conversation-group").filter({ hasText: "Forked Echo" }).first();
    await expect(group).toContainText("Branch reality (alternate)");
    await page.locator(".chat-conversation__select", { hasText: "Echo Scene" }).click();
    await expect(page.getByTestId("active-continuity")).toContainText("Forked Echo");
    await expect(page.getByTestId("conversation-message").last()).toContainText(
      "A signal from the fork.",
    );

    // Context drawer shows the 2.2 layers and the active continuity.
    await page.getByRole("button", { name: "Context & memory" }).click();
    const drawer = page.getByTestId("chat-context-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText("Active continuity");
    await expect(drawer).toContainText("Forked Echo");
    await expect(drawer).toContainText("Memory policy");
    await expect(drawer).toContainText("Inherited memory");
    await expect(drawer).toContainText("Narrative memory");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

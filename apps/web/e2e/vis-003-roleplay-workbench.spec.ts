import { expect, test } from "@playwright/test";
import { API_BASE, seedWorld, selectWorkspaceWorld } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

interface WorldRecord {
  readonly metadata: Readonly<Record<string, unknown>>;
}

test.describe("Phase 3 SillyTavern-inspired roleplay workbench", () => {
  test("edits character cards, lorebook, persona, quick replies, message variants and chat themes", async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const seeded = await seedWorld(request, "R31");
    const mara = seeded.characters[0];

    // Author a character card through the Studio edit dialog.
    await page.goto("/#/studio/characters");
    await selectWorkspaceWorld(page, seeded.world.id);
    await page.getByRole("button", { name: `Edit character ${mara.name}` }).click();
    const characterDialog = page.getByRole("dialog", { name: "Edit character" });
    await expect(characterDialog).toBeVisible();
    await characterDialog.locator('input[name="tags"]').fill("guide, harbor");
    await characterDialog.locator('textarea[name="scenario"]').fill("Mara charts the night tide.");
    await characterDialog
      .locator('textarea[name="firstMessage"]')
      .fill("The lanterns are lit. Where shall we start?");
    await characterDialog
      .locator('textarea[name="exampleDialogue"]')
      .fill("Mara: Keep to the charts, traveler.");
    await characterDialog
      .locator('textarea[name="creatorNotes"]')
      .fill("Card notes for the harbor.");
    await characterDialog.getByRole("button", { name: "Save changes" }).click();
    await expect(characterDialog).toBeHidden();

    // Start a conversation: the greeting is inserted automatically.
    await page.goto("/#/studio/conversations");
    await selectWorkspaceWorld(page, seeded.world.id);
    await page.getByRole("button", { name: "New conversation" }).first().click();
    const conversationDialog = page.getByRole("dialog", { name: "New conversation" });
    await conversationDialog.locator('input[name="title"]').fill("Lantern Briefing");
    await conversationDialog.locator('select[name="characterId"]').selectOption(mara.id);
    await conversationDialog.locator('textarea[name="scene"]').fill("Dusk at the harbor beacon.");
    await conversationDialog.locator('input[name="insertGreeting"]').check();
    await conversationDialog.getByRole("button", { name: "Create conversation" }).click();
    await expect(conversationDialog).toBeHidden();
    await expect(page.getByTestId("conversation-message")).toHaveCount(1);
    await expect(page.getByTestId("conversation-message").first()).toContainText(
      "The lanterns are lit. Where shall we start?",
    );

    // Open the workbench and inspect the read-only character card preview.
    await page.getByRole("button", { name: "Workbench" }).click();
    const workbench = page.getByTestId("chat-workbench");
    await expect(workbench).toBeVisible();
    const cardPanel = page.getByTestId("workbench-card");
    await expect(cardPanel).toContainText("Mara charts the night tide.");
    await expect(cardPanel).toContainText("The lanterns are lit. Where shall we start?");
    await expect(cardPanel).toContainText("Mara: Keep to the charts, traveler.");
    await expect(cardPanel).toContainText("Card notes for the harbor.");
    await expect(cardPanel).toContainText("guide");

    // Save a constant World Info entry.
    await page.getByRole("tab", { name: "World Info", exact: true }).click();
    await page
      .getByTestId("workbench-lore")
      .getByRole("button", { name: "Add lorebook entry" })
      .click();
    const loreEntry = page.getByTestId("workbench-lore").locator(".chat-workbench__entry").first();
    await loreEntry.getByLabel("Keywords (comma separated)").fill("harbor, lantern");
    await loreEntry.locator("textarea").fill("The harbor lanterns burn blue at dusk.");
    await loreEntry.getByLabel("Always include").check();
    await page.getByRole("button", { name: "Save World Info" }).click();
    await expect(workbench).toBeVisible();
    await expect
      .poll(async () => {
        const response = await request.get(`${API_BASE}/worlds/${seeded.world.id}`);
        if (!response.ok()) return 0;
        const world = (await response.json()) as WorldRecord;
        const lorebook = world.metadata["lorebook"];
        return Array.isArray(lorebook) ? lorebook.length : 0;
      })
      .toBe(1);
    const worldResponse = await request.get(`${API_BASE}/worlds/${seeded.world.id}`);
    const worldRecord = (await worldResponse.json()) as WorldRecord;
    expect(worldRecord.metadata["lorebook"]).toEqual([
      expect.objectContaining({
        keys: ["harbor", "lantern"],
        content: "The harbor lanterns burn blue at dusk.",
        constant: true,
        enabled: true,
      }),
    ]);

    // Save persona, prompt preset and author's note on the conversation.
    await page.getByRole("tab", { name: "Prompt preset & persona", exact: true }).click();
    const promptPanel = page.getByTestId("workbench-prompt");
    await promptPanel.getByLabel("Player persona name").fill("Iria");
    await promptPanel
      .getByLabel("Player persona description")
      .fill("A lantern keeper from the outer isles.");
    await promptPanel.getByLabel("Prompt preset name").fill("Harbor preset");
    await promptPanel.getByLabel("System prompt").fill("Keep the prose atmospheric and concise.");
    await promptPanel.getByLabel("Author's note").fill("Night falls over the harbor.");
    await promptPanel.getByRole("button", { name: "Save roleplay settings" }).click();
    await expect(page.locator(".toast-region")).toContainText("Roleplay settings saved");

    // Save two quick replies: one plain text and one slash-command macro.
    await page.getByRole("tab", { name: "Quick replies", exact: true }).click();
    const quickPanel = page.getByTestId("workbench-quick");
    await quickPanel.getByRole("button", { name: "Add quick reply" }).click();
    const firstQuick = quickPanel.locator(".chat-workbench__entry").nth(0);
    await firstQuick.getByLabel("Label").fill("Roll check");
    await firstQuick.getByLabel("Text or slash command").fill("/roll 2d6+1");
    await quickPanel.getByRole("button", { name: "Add quick reply" }).click();
    const secondQuick = quickPanel.locator(".chat-workbench__entry").nth(1);
    await secondQuick.getByLabel("Label").fill("Signal phrase");
    await secondQuick.getByLabel("Text or slash command").fill("Raise the lantern high.");
    await quickPanel.getByRole("button", { name: "Save quick replies" }).click();
    await expect(page.locator(".toast-region")).toContainText("Quick replies saved");

    const quickBar = page.locator(".chat-quick-replies");
    await expect(quickBar).toBeVisible();
    const composer = page.locator('textarea[name="content"]');

    // Plain-text quick reply fills the composer without sending.
    await quickBar.getByRole("button", { name: "Signal phrase" }).click();
    await expect(composer).toHaveValue("Raise the lantern high.");
    await expect(page.getByTestId("conversation-message")).toHaveCount(1);

    // Slash-command quick reply sends a rendered roll immediately.
    await quickBar.getByRole("button", { name: "Roll check" }).click();
    await expect(page.getByTestId("conversation-message").last()).toContainText(
      /Rolled 2d6\+1: \d+, \d+ = \d+/,
    );

    // Slash commands in the composer: /help notice, /me action, /clear draft.
    await composer.fill("/help");
    await composer.press("Enter");
    await expect(page.locator(".inline-notice").filter({ hasText: "Command" })).toContainText(
      "Commands: /help, /roll [NdS±M], /me <action>, /ooc <text>, /clear.",
    );
    await composer.fill("/me waves at the lantern");
    await composer.press("Enter");
    await expect(page.getByTestId("conversation-message").last()).toContainText(
      "*waves at the lantern*",
    );
    await composer.fill("draft to clear");
    await composer.fill("/clear");
    await composer.press("Enter");
    await expect(composer).toHaveValue("");
    await expect(page.locator(".inline-notice").filter({ hasText: "Command" })).toContainText(
      "Composer cleared.",
    );

    // Edit a message, append a persisted variant and swipe between variants.
    await composer.fill("First line");
    await composer.press("Enter");
    const editedMessage = page.getByTestId("conversation-message").last();
    await expect(editedMessage).toContainText("First line");
    await expect(page.getByTestId("message-variants")).toHaveCount(0);

    await editedMessage.getByRole("button", { name: "Edit message" }).click();
    await editedMessage.getByLabel("Edit message content").fill("First line edited");
    await editedMessage.getByRole("button", { name: "Save message" }).click();
    await expect(editedMessage.locator(".chat-message__content")).toHaveText("First line edited");

    await editedMessage.getByRole("button", { name: "New variant" }).click();
    await editedMessage.getByLabel("New message variant").fill("Second variant line");
    await editedMessage.getByRole("button", { name: "Save variant" }).click();
    await expect(editedMessage.locator(".chat-message__content")).toHaveText("Second variant line");
    await expect(editedMessage.getByTestId("message-variants")).toContainText("Variant 2/2");
    await editedMessage.getByRole("button", { name: "Previous variant" }).click();
    await expect(editedMessage.locator(".chat-message__content")).toHaveText("First line edited");
    await expect(editedMessage.getByTestId("message-variants")).toContainText("Variant 1/2");
    await editedMessage.getByRole("button", { name: "Next variant" }).click();
    await expect(editedMessage.locator(".chat-message__content")).toHaveText("Second variant line");

    // Delete a message through the explicit inline confirmation.
    await composer.fill("Temporary line");
    await composer.press("Enter");
    const temporaryMessage = page.getByTestId("conversation-message").last();
    await expect(temporaryMessage).toContainText("Temporary line");
    const countBeforeDelete = await page.getByTestId("conversation-message").count();
    await temporaryMessage.getByRole("button", { name: "Delete message" }).click();
    await temporaryMessage.getByRole("button", { name: "Confirm delete message" }).click();
    await expect(page.getByTestId("conversation-message")).toHaveCount(countBeforeDelete - 1);
    await expect(
      page.getByTestId("conversation-message").filter({ hasText: "Temporary line" }),
    ).toHaveCount(0);

    // Chat-scoped theme selection is stored locally and applied through a data attribute.
    const themeSelect = page.getByLabel("Chat theme", { exact: true });
    await themeSelect.selectOption("midnight");
    await expect(page.locator(".chat-workbench-layout")).toHaveAttribute(
      "data-chat-theme",
      "midnight",
    );
    expect(await page.evaluate(() => window.localStorage.getItem("narrative.chat-theme.v1"))).toBe(
      "midnight",
    );

    // Reload and verify card, lorebook, persona, quick replies, variants and theme persisted.
    await page.reload();
    await selectWorkspaceWorld(page, seeded.world.id);
    await expect(page.locator(".chat-workbench-layout")).toHaveAttribute(
      "data-chat-theme",
      "midnight",
    );
    await expect(page.getByLabel("Chat theme", { exact: true })).toHaveValue("midnight");
    const reloadedMessage = page.getByTestId("conversation-message").last();
    await expect(reloadedMessage.locator(".chat-message__content")).toHaveText(
      "Second variant line",
    );
    await expect(reloadedMessage.getByTestId("message-variants")).toContainText("Variant 2/2");
    await expect(
      page.getByTestId("conversation-message").filter({ hasText: "Temporary line" }),
    ).toHaveCount(0);
    await expect(page.locator(".chat-quick-replies")).toContainText("Roll check");
    await expect(page.locator(".chat-quick-replies")).toContainText("Signal phrase");

    await page.getByRole("button", { name: "Workbench" }).click();
    await page.getByRole("tab", { name: "World Info", exact: true }).click();
    const persistedLore = page
      .getByTestId("workbench-lore")
      .locator(".chat-workbench__entry")
      .first();
    await expect(persistedLore.getByLabel("Keywords (comma separated)")).toHaveValue(
      "harbor, lantern",
    );
    await expect(persistedLore.locator("textarea")).toHaveValue(
      "The harbor lanterns burn blue at dusk.",
    );
    await expect(persistedLore.getByLabel("Always include")).toBeChecked();

    await page.getByRole("tab", { name: "Prompt preset & persona", exact: true }).click();
    await expect(
      page.getByTestId("workbench-prompt").getByLabel("Player persona name"),
    ).toHaveValue("Iria");
    await expect(page.getByTestId("workbench-prompt").getByLabel("Prompt preset name")).toHaveValue(
      "Harbor preset",
    );
    await expect(page.getByTestId("workbench-prompt").getByLabel("Author's note")).toHaveValue(
      "Night falls over the harbor.",
    );

    await page.getByRole("tab", { name: "Quick replies", exact: true }).click();
    const persistedQuick = page.getByTestId("workbench-quick").locator(".chat-workbench__entry");
    await expect(persistedQuick).toHaveCount(2);
    await expect(persistedQuick.nth(0).getByLabel("Label")).toHaveValue("Roll check");
    await expect(persistedQuick.nth(0).getByLabel("Text or slash command")).toHaveValue(
      "/roll 2d6+1",
    );
    await expect(persistedQuick.nth(1).getByLabel("Label")).toHaveValue("Signal phrase");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

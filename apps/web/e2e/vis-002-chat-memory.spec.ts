import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { API_BASE, seedWorld, selectWorkspaceWorld } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

async function startMockAiServer(): Promise<{
  readonly baseUrl: string;
  readonly close: () => Promise<void>;
  setSlowNextStream: (slow: boolean) => void;
}> {
  let slowNextStream = false;
  const server: Server = createServer(async (req, res) => {
    const path = req.url ?? "";
    if (req.method === "GET" && path.endsWith("/models")) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "e2e-roleplay-model" }, { id: "e2e-fast-model" }] }));
      return;
    }

    if (req.method === "POST" && path.endsWith("/chat/completions")) {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        messages?: Array<{ role?: string; content?: string }>;
      };
      const prompt = parsed.messages?.[1]?.content ?? "";

      if (prompt.includes("Reply with the single word: ok")) {
        res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8" });
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "ok" } }] })}\n\n`);
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }

      if (slowNextStream) {
        slowNextStream = false;
        res.writeHead(200, {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache",
        });
        res.write(
          `data: ${JSON.stringify({ choices: [{ delta: { content: '{"reply":"Partial wave before abort' } }] })}\n\n`,
        );
        await new Promise((resolve) => setTimeout(resolve, 4_000));
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: '."}' } }] })}\n\n`);
          res.write("data: [DONE]\n\n");
          res.end();
        }
        return;
      }

      res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8" });
      res.write(
        `data: ${JSON.stringify({ choices: [{ delta: { content: '{"reply":"The harbor tide ' } }] })}\n\n`,
      );
      await new Promise((resolve) => setTimeout(resolve, 40));
      res.write(
        `data: ${JSON.stringify({ choices: [{ delta: { content: 'answers your beacon.","canonProposal":null}' } }] })}\n\n`,
      );
      res.write("data: [DONE]\n\n");
      res.end();
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  const port = typeof addr === "object" && addr !== null ? addr.port : 0;
  return {
    baseUrl: `http://127.0.0.1:${port}/v1`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
    setSlowNextStream: (slow: boolean) => {
      slowNextStream = slow;
    },
  };
}

test.describe("Phase 2.1 Chat Engine, AI Provider Probe and Narrative Memory", () => {
  test("configures provider with topP/contextWindow, streams SSE replies, inspects memory, cancels, restores and deletes", async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const seeded = await seedWorld(request, "P21");
    const mockAi = await startMockAiServer();
    let createdProviderId: string | null = null;

    try {
      await page.goto("/#/settings/ai");
      await expect(page.getByTestId("settings-ai")).toBeVisible();

      await page.getByRole("button", { name: "Add provider" }).first().click();
      const dialog = page.getByRole("dialog", { name: "Add AI provider" });
      await expect(dialog).toBeVisible();
      await dialog.locator('input[name="providerName"]').fill("Mock Stream Engine");
      await dialog.locator('input[name="baseUrl"]').fill(mockAi.baseUrl);
      await dialog.locator('input[name="apiKey"]').fill("sk-e2e-write-only-secret");
      await dialog.locator('input[name="model"]').fill("e2e-roleplay-model");
      await dialog.locator('input[name="topP"]').fill("0.9");
      await dialog.locator('input[name="contextWindow"]').fill("4096");
      await dialog.getByRole("button", { name: "Create provider" }).click();
      await expect(dialog).toBeHidden();

      const providerCard = page.locator(".provider-card", { hasText: "Mock Stream Engine" });
      await expect(providerCard).toBeVisible();
      await providerCard.getByRole("button", { name: "Probe streaming & chat" }).click();
      await expect(providerCard).toContainText("SSE streaming supported");
      await expect(providerCard).toContainText("Last test passed");

      const providersRes = await request.get(`${API_BASE}/ai/providers`);
      const providersBody = (await providersRes.json()) as {
        items: Array<{ id: string; name: string }>;
      };
      createdProviderId =
        providersBody.items.find((item) => item.name === "Mock Stream Engine")?.id ?? null;

      await page.goto("/#/studio/conversations");
      await selectWorkspaceWorld(page, seeded.world.id);

      // Conversation 1 with Mara about tidal beacon
      await page.getByRole("button", { name: "New conversation" }).first().click();
      const convDialog = page.getByRole("dialog", { name: "New conversation" });
      await convDialog.locator('input[name="title"]').fill("Beacon Watch");
      await convDialog.locator('textarea[name="scene"]').fill("Dusk at the tidal charts.");
      await convDialog.getByRole("button", { name: "Create conversation" }).click();
      await expect(convDialog).toBeHidden();

      // Send manual message using Enter key
      const composer = page.locator('textarea[name="content"]');
      await composer.fill("Light the brass lantern near the harbor beacon.");
      await composer.press("Enter");
      await expect(page.getByTestId("conversation-message")).toContainText([
        "Light the brass lantern near the harbor beacon.",
      ]);

      // Stream real AI reply
      await page.getByRole("button", { name: "Generate AI reply" }).click();
      await expect(page.getByTestId("conversation-message").last()).toContainText(
        "The harbor tide answers your beacon.",
      );

      // Create Conversation 2 with Mara and inspect cross-conversation narrative memory
      await page.getByRole("button", { name: "New conversation" }).first().click();
      const conv2Dialog = page.getByRole("dialog", { name: "New conversation" });
      await conv2Dialog.locator('input[name="title"]').fill("Harbor Follow-up");
      await conv2Dialog
        .locator('textarea[name="scene"]')
        .fill("Checking the brass lantern and beacon.");
      await conv2Dialog.getByRole("button", { name: "Create conversation" }).click();
      await expect(conv2Dialog).toBeHidden();

      await page.getByRole("button", { name: "Context & memory" }).click();
      const drawer = page.getByTestId("chat-context-drawer");
      await expect(drawer).toBeVisible();
      await expect(drawer).toContainText("Beacon Watch");
      await expect(drawer).toContainText("Non-canon memory");

      // Cancel in-flight slow SSE generation and verify partial saved without duplicates
      mockAi.setSlowNextStream(true);
      await composer.fill("Describe the incoming storm.");
      await page.getByRole("button", { name: "Send and generate AI reply" }).click();
      const cancelBtn = page.getByRole("button", { name: "Cancel generation" });
      await expect(cancelBtn).toBeVisible();
      await expect(page.getByTestId("conversation-streaming-message")).toContainText(
        "Partial wave before abort",
      );
      await cancelBtn.click();
      await expect(page.getByTestId("conversation-message").last()).toContainText(
        "Partial wave before abort",
      );

      // Reload verifies persistence
      await page.reload();
      await selectWorkspaceWorld(page, seeded.world.id);
      await expect(page.getByTestId("conversation-message").last()).toContainText(
        "Partial wave before abort",
      );

      // Archive, show archived, restore, then delete permanently
      await page.getByRole("button", { name: "Archive", exact: true }).click();
      const archiveDialog = page.getByRole("dialog", { name: "Archive conversation" });
      await archiveDialog.getByRole("button", { name: "Archive", exact: true }).click();
      await expect(archiveDialog).toBeHidden();

      await page.getByLabel("Show archived conversations").check();
      await page.locator(".chat-conversation__select", { hasText: "Harbor Follow-up" }).click();
      await page.getByRole("button", { name: "Restore", exact: true }).click();
      await expect(page.locator(".chat-panel__controls")).toContainText("active");

      await page.getByRole("button", { name: "Delete", exact: true }).click();
      const deleteDialog = page.getByRole("dialog", { name: "Delete conversation" });
      await expect(deleteDialog).toBeVisible();
      await deleteDialog.getByRole("button", { name: "Delete permanently" }).click();
      await expect(deleteDialog).toBeHidden();

      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
    } finally {
      if (createdProviderId !== null) {
        await request
          .delete(`${API_BASE}/ai/providers/${createdProviderId}`)
          .catch(() => undefined);
      }
      await mockAi.close();
    }
  });
});

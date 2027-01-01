import { useEffect, useMemo, useState } from "react";
import {
  parseCharacterCard,
  parseLorebook,
  parseQuickReplies,
  parseRoleplayConfig,
  withRoleplayConfig,
  type CharacterDto,
  type ConversationDto,
  type QuickReply,
  type WorldDto,
} from "@narrative/contracts";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Tabs } from "../components/Tabs";
import { useToast } from "../components/Toast";
import { mutationFailureView } from "../data/outcomes";
import { useApp } from "../state/app-context";
import { t } from "../i18n";
import { InlineNotice } from "./shared";

export type ChatWorkbenchTab = "card" | "lore" | "prompt" | "quick";

interface LoreDraft {
  readonly id: string;
  readonly keys: string;
  readonly content: string;
  readonly enabled: boolean;
  readonly constant: boolean;
  readonly priority: string;
  readonly caseSensitive: boolean;
}

function newLocalId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function toLoreDrafts(world: WorldDto): LoreDraft[] {
  return parseLorebook(world.metadata).map((entry) => ({
    id: entry.id,
    keys: entry.keys.join(", "),
    content: entry.content,
    enabled: entry.enabled,
    constant: entry.constant,
    priority: String(entry.priority),
    caseSensitive: entry.caseSensitive,
  }));
}

function splitKeys(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed.length === 0) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export interface ChatWorkbenchProps {
  readonly conversation: ConversationDto;
  readonly character: CharacterDto;
  readonly world: WorldDto;
  readonly active: boolean;
  readonly hasMessages: boolean;
  readonly greetingBusy: boolean;
  readonly initialTab?: ChatWorkbenchTab;
  readonly onInsertGreeting: () => void;
  readonly onConversationUpdated: (conversation: ConversationDto) => void;
  readonly onWorldUpdated: (world: WorldDto) => void;
}

export function ChatWorkbench({
  conversation,
  character,
  world,
  active,
  hasMessages,
  greetingBusy,
  initialTab = "card",
  onInsertGreeting,
  onConversationUpdated,
  onWorldUpdated,
}: ChatWorkbenchProps) {
  const app = useApp();
  const toast = useToast();
  const [tab, setTab] = useState<ChatWorkbenchTab>(initialTab);
  const card = useMemo(() => parseCharacterCard(character.metadata), [character.metadata]);

  // Character card preview is read-only here; editing lives in the character dialog.
  const [loreDrafts, setLoreDrafts] = useState<LoreDraft[]>(() => toLoreDrafts(world));
  const [loreSaving, setLoreSaving] = useState(false);
  const [loreError, setLoreError] = useState<string | null>(null);

  const initialRoleplay = useMemo(
    () => parseRoleplayConfig(conversation.metadata),
    [conversation.metadata],
  );
  const [personaName, setPersonaName] = useState(initialRoleplay.persona.name);
  const [personaDescription, setPersonaDescription] = useState(initialRoleplay.persona.description);
  const [presetName, setPresetName] = useState(initialRoleplay.preset.name);
  const [systemPrompt, setSystemPrompt] = useState(initialRoleplay.preset.systemPrompt);
  const [authorNote, setAuthorNote] = useState(initialRoleplay.preset.authorNote);
  const [roleplaySaving, setRoleplaySaving] = useState(false);
  const [roleplayError, setRoleplayError] = useState<string | null>(null);

  const [quickReplies, setQuickReplies] = useState<QuickReply[]>(() => [
    ...parseQuickReplies(conversation.metadata),
  ]);
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);

  useEffect(() => {
    setLoreDrafts(toLoreDrafts(world));
  }, [world]);

  useEffect(() => {
    const parsed = parseRoleplayConfig(conversation.metadata);
    setPersonaName(parsed.persona.name);
    setPersonaDescription(parsed.persona.description);
    setPresetName(parsed.preset.name);
    setSystemPrompt(parsed.preset.systemPrompt);
    setAuthorNote(parsed.preset.authorNote);
  }, [conversation.metadata]);

  useEffect(() => {
    setQuickReplies([...parseQuickReplies(conversation.metadata)]);
  }, [conversation.metadata]);

  function updateLoreDraft(id: string, patch: Partial<LoreDraft>): void {
    setLoreDrafts((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    );
  }

  async function saveLorebook(): Promise<void> {
    if (loreSaving) return;
    setLoreSaving(true);
    setLoreError(null);
    try {
      const entries = loreDrafts
        .filter((entry) => entry.content.trim().length > 0)
        .map((entry) => ({
          id: entry.id,
          keys: splitKeys(entry.keys),
          content: entry.content.trim(),
          enabled: entry.enabled,
          constant: entry.constant,
          priority: Number.parseInt(entry.priority, 10) || 0,
          caseSensitive: entry.caseSensitive,
        }));
      const nextMetadata = { ...world.metadata, lorebook: entries } as WorldDto["metadata"];
      const updated = await app.client.updateWorld(world.id, {
        metadata: nextMetadata,
        expectedVersion: world.version,
      });
      toast.notify({
        tone: "success",
        title: t("World Info saved"),
        description: world.name,
      });
      onWorldUpdated(updated);
    } catch (error) {
      setLoreError(mutationFailureView(error).message);
    } finally {
      setLoreSaving(false);
    }
  }

  async function saveRoleplay(): Promise<void> {
    if (roleplaySaving) return;
    setRoleplaySaving(true);
    setRoleplayError(null);
    try {
      const metadata = withRoleplayConfig(conversation.metadata, {
        persona: { name: personaName.trim(), description: personaDescription.trim() },
        preset: {
          name: presetName.trim(),
          systemPrompt: systemPrompt.trim(),
          authorNote: authorNote.trim(),
        },
      });
      const updated = await app.client.updateConversation(conversation.id, {
        metadata: metadata as ConversationDto["metadata"],
        expectedVersion: conversation.version,
      });
      toast.notify({
        tone: "success",
        title: t("Roleplay settings saved"),
        description: updated.title,
      });
      onConversationUpdated(updated);
    } catch (error) {
      setRoleplayError(mutationFailureView(error).message);
    } finally {
      setRoleplaySaving(false);
    }
  }

  async function saveQuickReplies(): Promise<void> {
    if (quickSaving) return;
    setQuickSaving(true);
    setQuickError(null);
    try {
      const normalized = quickReplies
        .filter((reply) => reply.content.trim().length > 0)
        .map((reply) => ({
          id: reply.id,
          label: reply.label.trim().slice(0, 60) || reply.content.trim().slice(0, 60),
          content: reply.content.trim(),
        }));
      const metadata = {
        ...conversation.metadata,
        quickReplies: normalized,
      } as ConversationDto["metadata"];
      const updated = await app.client.updateConversation(conversation.id, {
        metadata,
        expectedVersion: conversation.version,
      });
      toast.notify({
        tone: "success",
        title: t("Quick replies saved"),
        description: updated.title,
      });
      onConversationUpdated(updated);
    } catch (error) {
      setQuickError(mutationFailureView(error).message);
    } finally {
      setQuickSaving(false);
    }
  }

  const cardContent = (
    <div className="chat-workbench__body" data-testid="workbench-card">
      <p className="eyebrow">{t("Character card")}</p>
      <p className="subtle">
        {t(
          "Card fields are stored in character metadata and injected as Layer A of every narrative prompt.",
        )}
      </p>
      {card.tags.length > 0 ? (
        <div className="badge-row">
          {card.tags.map((tag) => (
            <Badge key={tag} tone="bronze">
              {tag}
            </Badge>
          ))}
        </div>
      ) : null}
      <div className="chat-workbench__field">
        <span className="field__label">{t("Scenario")}</span>
        <p className="chat-workbench__value">{card.scenario || t("Not set")}</p>
      </div>
      <div className="chat-workbench__field">
        <span className="field__label">{t("Greeting")}</span>
        <p className="chat-workbench__value">{card.firstMessage || t("Not set")}</p>
        {active && card.firstMessage.length > 0 ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            loading={greetingBusy}
            onClick={onInsertGreeting}
          >
            {hasMessages ? t("Insert greeting again") : t("Start with greeting")}
          </Button>
        ) : null}
      </div>
      <div className="chat-workbench__field">
        <span className="field__label">{t("Example dialogue")}</span>
        <p className="chat-workbench__value">{card.exampleDialogue || t("Not set")}</p>
      </div>
      <div className="chat-workbench__field">
        <span className="field__label">{t("Creator notes")}</span>
        <p className="chat-workbench__value">{card.creatorNotes || t("Not set")}</p>
      </div>
      <p className="subtle">
        {t("Edit these card fields from the character Edit dialog in Studio or the catalog.")}
      </p>
    </div>
  );

  const loreContent = (
    <div className="chat-workbench__body" data-testid="workbench-lore">
      <p className="eyebrow">{t("World Info / Lorebook")}</p>
      <p className="subtle">
        {t(
          "Entries are stored in world metadata. Constant entries are always injected; keyword entries are matched deterministically against recent messages, the scene and the title.",
        )}
      </p>
      {loreDrafts.length === 0 ? (
        <p className="subtle">{t("No lorebook entries yet for this world.")}</p>
      ) : (
        <ul className="chat-workbench__list">
          {loreDrafts.map((entry, index) => (
            <li key={entry.id} className="chat-workbench__entry">
              <div className="chat-workbench__entry-head">
                <strong>{t("Entry {number}", { number: index + 1 })}</strong>
                <Button
                  variant="ghost"
                  size="sm"
                  icon="close"
                  onClick={() =>
                    setLoreDrafts((current) => current.filter((item) => item.id !== entry.id))
                  }
                >
                  {t("Remove")}
                </Button>
              </div>
              <label className="field">
                <span className="field__label">{t("Keywords (comma separated)")}</span>
                <input
                  className="input"
                  value={entry.keys}
                  onChange={(event) => updateLoreDraft(entry.id, { keys: event.target.value })}
                  maxLength={600}
                  autoComplete="off"
                />
              </label>
              <label className="field">
                <span className="field__label">{t("Content")}</span>
                <textarea
                  className="textarea"
                  value={entry.content}
                  onChange={(event) => updateLoreDraft(entry.id, { content: event.target.value })}
                  rows={3}
                  maxLength={6000}
                />
              </label>
              <div className="chat-workbench__checks">
                <label className="toggle-field">
                  <input
                    type="checkbox"
                    checked={entry.enabled}
                    onChange={(event) =>
                      updateLoreDraft(entry.id, { enabled: event.target.checked })
                    }
                  />
                  <span>{t("Enabled")}</span>
                </label>
                <label className="toggle-field">
                  <input
                    type="checkbox"
                    checked={entry.constant}
                    onChange={(event) =>
                      updateLoreDraft(entry.id, { constant: event.target.checked })
                    }
                  />
                  <span>{t("Always include")}</span>
                </label>
                <label className="toggle-field">
                  <input
                    type="checkbox"
                    checked={entry.caseSensitive}
                    onChange={(event) =>
                      updateLoreDraft(entry.id, { caseSensitive: event.target.checked })
                    }
                  />
                  <span>{t("Case sensitive")}</span>
                </label>
                <label className="field chat-workbench__priority">
                  <span className="field__label">{t("Priority")}</span>
                  <input
                    className="input"
                    type="number"
                    step={1}
                    value={entry.priority}
                    onChange={(event) =>
                      updateLoreDraft(entry.id, { priority: event.target.value })
                    }
                  />
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="row-actions">
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          disabled={!active}
          onClick={() =>
            setLoreDrafts((current) => [
              ...current,
              {
                id: newLocalId("lore"),
                keys: "",
                content: "",
                enabled: true,
                constant: false,
                priority: "0",
                caseSensitive: false,
              },
            ])
          }
        >
          {t("Add lorebook entry")}
        </Button>
        <Button
          variant="primary"
          size="sm"
          loading={loreSaving}
          disabled={!active}
          onClick={() => void saveLorebook()}
        >
          {t("Save World Info")}
        </Button>
      </div>
      {loreError !== null ? (
        <InlineNotice tone="error" title={t("World Info save failed")}>
          {loreError}
        </InlineNotice>
      ) : null}
    </div>
  );

  const promptContent = (
    <div className="chat-workbench__body" data-testid="workbench-prompt">
      <p className="eyebrow">{t("Prompt preset & persona")}</p>
      <p className="subtle">
        {t("Stored per conversation in metadata and injected as Layer L of the narrative prompt.")}
      </p>
      <label className="field">
        <span className="field__label">{t("Player persona name")}</span>
        <input
          className="input"
          value={personaName}
          onChange={(event) => setPersonaName(event.target.value)}
          maxLength={120}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Player persona description")}</span>
        <textarea
          className="textarea"
          value={personaDescription}
          onChange={(event) => setPersonaDescription(event.target.value)}
          rows={2}
          maxLength={4000}
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Prompt preset name")}</span>
        <input
          className="input"
          value={presetName}
          onChange={(event) => setPresetName(event.target.value)}
          maxLength={120}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("System prompt")}</span>
        <textarea
          className="textarea"
          value={systemPrompt}
          onChange={(event) => setSystemPrompt(event.target.value)}
          rows={3}
          maxLength={8000}
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Author's note")}</span>
        <textarea
          className="textarea"
          value={authorNote}
          onChange={(event) => setAuthorNote(event.target.value)}
          rows={2}
          maxLength={4000}
        />
      </label>
      <div className="row-actions">
        <Button
          variant="primary"
          size="sm"
          loading={roleplaySaving}
          disabled={!active}
          onClick={() => void saveRoleplay()}
        >
          {t("Save roleplay settings")}
        </Button>
      </div>
      {roleplayError !== null ? (
        <InlineNotice tone="error" title={t("Roleplay settings save failed")}>
          {roleplayError}
        </InlineNotice>
      ) : null}
    </div>
  );

  const quickContent = (
    <div className="chat-workbench__body" data-testid="workbench-quick">
      <p className="eyebrow">{t("Quick replies")}</p>
      <p className="subtle">
        {t(
          "Quick replies are stored per conversation. Plain text fills the composer; commands such as /roll d20 or /me smile run when clicked.",
        )}
      </p>
      {quickReplies.length === 0 ? (
        <p className="subtle">{t("No quick replies yet.")}</p>
      ) : (
        <ul className="chat-workbench__list">
          {quickReplies.map((reply) => (
            <li key={reply.id} className="chat-workbench__entry">
              <label className="field">
                <span className="field__label">{t("Label")}</span>
                <input
                  className="input"
                  value={reply.label}
                  onChange={(event) =>
                    setQuickReplies((current) =>
                      current.map((item) =>
                        item.id === reply.id ? { ...item, label: event.target.value } : item,
                      ),
                    )
                  }
                  maxLength={60}
                  autoComplete="off"
                />
              </label>
              <label className="field">
                <span className="field__label">{t("Text or slash command")}</span>
                <textarea
                  className="textarea"
                  value={reply.content}
                  onChange={(event) =>
                    setQuickReplies((current) =>
                      current.map((item) =>
                        item.id === reply.id ? { ...item, content: event.target.value } : item,
                      ),
                    )
                  }
                  rows={2}
                  maxLength={4000}
                />
              </label>
              <Button
                variant="ghost"
                size="sm"
                icon="close"
                onClick={() =>
                  setQuickReplies((current) => current.filter((item) => item.id !== reply.id))
                }
              >
                {t("Remove")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="row-actions">
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          disabled={!active}
          onClick={() =>
            setQuickReplies((current) => [
              ...current,
              { id: newLocalId("qr"), label: "", content: "" },
            ])
          }
        >
          {t("Add quick reply")}
        </Button>
        <Button
          variant="primary"
          size="sm"
          loading={quickSaving}
          disabled={!active}
          onClick={() => void saveQuickReplies()}
        >
          {t("Save quick replies")}
        </Button>
      </div>
      {quickError !== null ? (
        <InlineNotice tone="error" title={t("Quick replies save failed")}>
          {quickError}
        </InlineNotice>
      ) : null}
    </div>
  );

  return (
    <aside className="chat-workbench" aria-label={t("Chat workbench")} data-testid="chat-workbench">
      <Tabs
        label={t("Chat workbench sections")}
        activeId={tab}
        onChange={(id) => setTab(id as ChatWorkbenchTab)}
        items={[
          { id: "card", label: "Character card", content: cardContent },
          { id: "lore", label: "World Info", content: loreContent },
          { id: "prompt", label: "Prompt preset & persona", content: promptContent },
          { id: "quick", label: "Quick replies", content: quickContent },
        ]}
      />
      {!active ? (
        <p className="subtle">{t("Restore this conversation to edit its workbench settings.")}</p>
      ) : null}
    </aside>
  );
}

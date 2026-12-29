import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type {
  AiStatusResponse,
  CanonChangeDto,
  CanonProposalDto,
  CharacterDto,
  ConversationDto,
  MessageDto,
  StoryDto,
} from "@narrative/contracts";
import { Badge, type BadgeTone } from "../components/Badge";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormDialog, type FormSubmitResult } from "../components/FormDialog";
import { IconButton } from "../components/IconButton";
import { LoadingState } from "../components/LoadingState";
import { useToast } from "../components/Toast";
import { mutationFailureView } from "../data/outcomes";
import { useApiResource, type ApiResource } from "../data/useApiResource";
import { formatTimestamp, shortenId } from "../format";
import { useApp } from "../state/app-context";
import { ArchiveEntityDialog } from "./ManageDialogs";
import { InlineNotice, NoWorldState, PageHeader } from "./shared";
import { t } from "../i18n";

function proposalTone(status: CanonProposalDto["status"]): BadgeTone {
  switch (status) {
    case "pending":
      return "bronze";
    case "confirmed":
      return "sage";
    case "rejected":
      return "terracotta";
  }
}

function changeKindLabel(change: CanonChangeDto): string {
  switch (change.kind) {
    case "update_world_description":
      return t("World description");
    case "update_character_description":
      return t("Character description");
    case "update_character_status":
      return t("Character status");
    case "update_story_description":
      return t("Story description");
  }
}

function CanonChangeItem({
  change,
  characterNames,
  storyNames,
}: {
  readonly change: CanonChangeDto;
  readonly characterNames: ReadonlyMap<string, string>;
  readonly storyNames: ReadonlyMap<string, string>;
}) {
  let target = "";
  if (change.kind === "update_character_description" || change.kind === "update_character_status") {
    target = characterNames.get(change.characterId) ?? shortenId(change.characterId);
  } else if (change.kind === "update_story_description") {
    target = storyNames.get(change.storyId) ?? shortenId(change.storyId);
  }
  return (
    <li className="canon-change">
      <div className="canon-change__head">
        <Badge tone="bronze">{changeKindLabel(change)}</Badge>
        {target.length > 0 ? <span className="mono subtle">{target}</span> : null}
      </div>
      {change.kind === "update_character_status" ? (
        <p className="canon-change__value">
          {t("New status: {status}", { status: change.status })}
        </p>
      ) : (
        <p className="canon-change__description">{change.description}</p>
      )}
    </li>
  );
}

function MessageBubble({ message }: { readonly message: MessageDto }) {
  return (
    <article className="chat-message" data-role={message.role} data-testid="conversation-message">
      <header className="chat-message__meta">
        <span className="chat-message__author">{message.authorName}</span>
        <span className="mono subtle">{t("seq {sequence}", { sequence: message.sequence })}</span>
        <time className="subtle" dateTime={message.createdAt}>
          {formatTimestamp(message.createdAt)}
        </time>
      </header>
      <p className="chat-message__content">{message.content}</p>
    </article>
  );
}

function ProposalCard({
  proposal,
  characterNames,
  storyNames,
  resolving,
  onConfirm,
  onReject,
}: {
  readonly proposal: CanonProposalDto;
  readonly characterNames: ReadonlyMap<string, string>;
  readonly storyNames: ReadonlyMap<string, string>;
  readonly resolving: boolean;
  readonly onConfirm: (proposal: CanonProposalDto) => void;
  readonly onReject: (proposal: CanonProposalDto) => void;
}) {
  return (
    <article className="canon-proposal" data-status={proposal.status}>
      <header className="canon-proposal__header">
        <div>
          <p className="eyebrow">{t("Canon proposal")}</p>
          <h4 className="canon-proposal__summary editorial">{proposal.summary}</h4>
        </div>
        <Badge tone={proposalTone(proposal.status)}>{t(proposal.status)}</Badge>
      </header>
      <p className="subtle canon-proposal__meta">
        {t("Created {time}", { time: formatTimestamp(proposal.createdAt) })}
        {proposal.resolvedAt !== null
          ? ` · ${t("Resolved {time}", { time: formatTimestamp(proposal.resolvedAt) })}`
          : ""}
        {` · v${proposal.version}`}
      </p>
      <ul className="canon-change-list">
        {proposal.changes.map((change, index) => (
          <CanonChangeItem
            key={`${proposal.id}-${index}`}
            change={change}
            characterNames={characterNames}
            storyNames={storyNames}
          />
        ))}
      </ul>
      {proposal.status === "pending" ? (
        <footer className="canon-proposal__actions">
          <Button
            variant="primary"
            size="sm"
            loading={resolving}
            onClick={() => onConfirm(proposal)}
          >
            {t("Review and confirm")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={resolving}
            onClick={() => onReject(proposal)}
          >
            {t("Reject")}
          </Button>
        </footer>
      ) : null}
    </article>
  );
}

function ConversationThread({
  conversation,
  worldName,
  character,
  story,
  characters,
  stories,
  aiResource,
  onReloadAi,
  onContextChanged,
}: {
  readonly conversation: ConversationDto;
  readonly worldName: string;
  readonly character: CharacterDto;
  readonly story: StoryDto | null;
  readonly characters: readonly CharacterDto[];
  readonly stories: readonly StoryDto[];
  readonly aiResource: ApiResource<AiStatusResponse>;
  readonly onReloadAi: () => void;
  readonly onContextChanged: () => void;
}) {
  const app = useApp();
  const toast = useToast();
  const active = conversation.status !== "archived" && conversation.archivedAt === null;
  const [draft, setDraft] = useState("");
  const [role, setRole] = useState<"user" | "assistant">("user");
  const [sending, setSending] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<CanonProposalDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const messagesLoader = useCallback(
    (signal: AbortSignal) =>
      app.client.listConversationMessages(
        conversation.id,
        { limit: 100, order: "asc" },
        { signal },
      ),
    [app.client, conversation.id],
  );
  const messages = useApiResource(messagesLoader);

  const proposalsLoader = useCallback(
    (signal: AbortSignal) =>
      app.client.listConversationProposals(conversation.id, { limit: 20 }, { signal }),
    [app.client, conversation.id],
  );
  const proposals = useApiResource(proposalsLoader);

  const characterNames = useMemo(
    () => new Map(characters.map((item) => [item.id, item.name])),
    [characters],
  );
  const storyNames = useMemo(() => new Map(stories.map((item) => [item.id, item.name])), [stories]);
  const aiStatus = aiResource.state.status === "success" ? aiResource.state.data : null;
  const aiConfigured = aiStatus?.configured === true;
  const messageItems = messages.state.status === "success" ? messages.state.data.items : [];
  const proposalItems = proposals.state.status === "success" ? proposals.state.data.items : [];
  const pendingCount = proposalItems.filter((proposal) => proposal.status === "pending").length;

  function reportError(error: unknown): void {
    setActionError(mutationFailureView(error).message);
  }

  async function handleSend(event?: FormEvent): Promise<void> {
    event?.preventDefault();
    const content = draft.trim();
    if (content.length === 0) {
      setActionError(t("Write a message before sending."));
      return;
    }
    if (!active || sending || generating) return;
    setSending(true);
    setActionError(null);
    try {
      await app.client.appendConversationMessage(conversation.id, {
        role,
        ...(role === "assistant" ? { authorName: character.name } : {}),
        content,
      });
      setDraft("");
      messages.reload();
    } catch (error) {
      reportError(error);
    } finally {
      setSending(false);
    }
  }

  async function handleGenerate(): Promise<void> {
    if (!active || !aiConfigured || sending || generating) return;
    setGenerating(true);
    setActionError(null);
    const pendingDraft = draft.trim();
    try {
      if (pendingDraft.length > 0) {
        await app.client.appendConversationMessage(conversation.id, {
          role: "user",
          content: pendingDraft,
        });
        setDraft("");
      }
      const result = await app.client.generateConversationReply(conversation.id);
      messages.reload();
      proposals.reload();
      if (result.proposal !== null) {
        toast.notify({
          tone: "info",
          title: t("Canon proposal ready for review"),
          description: t(
            "The AI reply was saved. Review the proposed canon changes and confirm them explicitly before they are applied.",
          ),
        });
      }
    } catch (error) {
      if (pendingDraft.length > 0) {
        messages.reload();
      }
      reportError(error);
    } finally {
      setGenerating(false);
    }
  }

  async function handleReject(proposal: CanonProposalDto): Promise<void> {
    if (resolvingId !== null) return;
    setResolvingId(proposal.id);
    setActionError(null);
    try {
      await app.client.rejectCanonProposal(proposal.id, { expectedVersion: proposal.version });
      toast.notify({
        tone: "success",
        title: t("Canon proposal rejected"),
        description: proposal.summary,
      });
      proposals.reload();
    } catch (error) {
      reportError(error);
    } finally {
      setResolvingId(null);
    }
  }

  async function handleConfirm(proposal: CanonProposalDto): Promise<FormSubmitResult> {
    try {
      const result = await app.client.confirmCanonProposal(proposal.id, {
        expectedVersion: proposal.version,
      });
      toast.notify({
        tone: "success",
        title: t("Canon changes applied"),
        description: result.proposal.summary,
      });
      proposals.reload();
      onContextChanged();
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <section
      className="chat-panel"
      aria-label={t("Conversation {title}", { title: conversation.title })}
    >
      <header className="chat-panel__header">
        <div className="chat-panel__heading">
          <p className="eyebrow">{t("Roleplay conversation")}</p>
          <h2 className="editorial">{conversation.title}</h2>
          <p className="chat-panel__context subtle">
            {t("World context")}: <strong>{worldName}</strong> · {t("Character")}:{" "}
            <strong>{character.name}</strong> · {t("Story")}:{" "}
            <strong>{story?.name ?? t("None")}</strong>
          </p>
        </div>
        <div className="badge-row">
          <Badge tone={active ? "sage" : "terracotta"}>{t(conversation.status)}</Badge>
          <Badge>
            {t("record v")}
            {conversation.version}
          </Badge>
        </div>
      </header>

      {conversation.scene.length > 0 ? (
        <div className="chat-scene">
          <p className="eyebrow">{t("Scene")}</p>
          <p>{conversation.scene}</p>
        </div>
      ) : null}

      {!active ? (
        <InlineNotice tone="warning" title={t("Archived conversation")}>
          {t(
            "This conversation is preserved as history and no longer accepts new messages or AI replies.",
          )}
        </InlineNotice>
      ) : null}

      <div className="chat-messages" aria-live="polite">
        {messages.state.status === "loading" ? (
          <LoadingState label={t("Loading messages.")} compact />
        ) : null}
        {messages.state.status === "error" ? (
          <ErrorState
            title={t("Messages unavailable")}
            message={messages.state.error.message}
            onRetry={messages.reload}
          />
        ) : null}
        {messages.state.status === "success" && messageItems.length === 0 ? (
          <p className="chat-messages__empty subtle">
            {t(
              "No messages yet. Start the scene by writing as yourself or as the character; manual roleplay writing does not require AI.",
            )}
          </p>
        ) : null}
        {messageItems.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {messages.state.status === "success" && messages.state.data.total > messageItems.length ? (
          <p className="subtle table-note">
            {t("Showing the first {n} of {m} messages.", {
              n: messageItems.length,
              m: messages.state.data.total,
            })}
          </p>
        ) : null}
      </div>

      <section className="chat-proposals" aria-label={t("Canon proposals")}>
        <div className="chat-proposals__header">
          <div>
            <p className="eyebrow">{t("Canon proposals")}</p>
            <p className="subtle">
              {pendingCount > 0
                ? t("{count} proposal(s) await your explicit confirmation.", {
                    count: pendingCount,
                  })
                : t("No canon proposal is pending confirmation.")}
            </p>
          </div>
          {proposals.state.status === "success" ? (
            <Button variant="ghost" size="sm" icon="refresh" onClick={proposals.reload}>
              {t("Refresh")}
            </Button>
          ) : null}
        </div>
        {proposals.state.status === "loading" ? (
          <LoadingState label={t("Loading canon proposals.")} compact />
        ) : null}
        {proposals.state.status === "error" ? (
          <ErrorState
            title={t("Canon proposals unavailable")}
            message={proposals.state.error.message}
            onRetry={proposals.reload}
          />
        ) : null}
        {proposals.state.status === "success" && proposalItems.length === 0 ? (
          <p className="subtle">
            {t(
              "Canon changes proposed by the AI appear here. Nothing changes in the world, characters or stories until you confirm a proposal.",
            )}
          </p>
        ) : null}
        {proposalItems.map((proposal) => (
          <ProposalCard
            key={proposal.id}
            proposal={proposal}
            characterNames={characterNames}
            storyNames={storyNames}
            resolving={resolvingId === proposal.id}
            onConfirm={setConfirming}
            onReject={(item) => void handleReject(item)}
          />
        ))}
      </section>

      <div className="chat-ai">
        {aiResource.state.status === "loading" ? (
          <p className="subtle">{t("Checking AI provider status.")}</p>
        ) : null}
        {aiResource.state.status === "error" ? (
          <InlineNotice tone="warning" title={t("AI status unavailable")}>
            <p>{aiResource.state.error.message}</p>
            <Button variant="ghost" size="sm" onClick={onReloadAi}>
              {t("Retry")}
            </Button>
          </InlineNotice>
        ) : null}
        {aiStatus !== null && aiStatus.configured ? (
          <InlineNotice tone="info" title={t("AI reply provider ready")}>
            {t(
              "Model {model} receives the current world, character, story and conversation context. Proposed canon edits stay pending until you confirm them.",
              { model: aiStatus.model ?? "unknown" },
            )}
          </InlineNotice>
        ) : null}
        {aiStatus !== null && !aiStatus.configured ? (
          <InlineNotice tone="info" title={t("AI reply generation is not configured")}>
            {t(
              "Manual roleplay writing remains available. Configure NARRATIVE_AI_API_KEY and NARRATIVE_AI_MODEL on the server to enable AI-assisted replies.",
            )}
          </InlineNotice>
        ) : null}
      </div>

      {actionError !== null ? (
        <InlineNotice tone="error" title={t("Conversation action failed")}>
          {actionError}
        </InlineNotice>
      ) : null}

      <form className="chat-composer" onSubmit={(event) => void handleSend(event)}>
        <div className="chat-composer__controls">
          <label className="field chat-composer__role">
            <span className="field__label">{t("Write as")}</span>
            <select
              className="select"
              name="messageRole"
              value={role}
              onChange={(event) => setRole(event.target.value as "user" | "assistant")}
              disabled={!active || sending || generating}
            >
              <option value="user">{t("You")}</option>
              <option value="assistant">{character.name}</option>
            </select>
          </label>
          <label className="field chat-composer__input">
            <span className="field__label">{t("Message")}</span>
            <textarea
              className="textarea"
              name="content"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={3}
              maxLength={16_000}
              placeholder={t("Write the next line of the scene...")}
              disabled={!active || sending || generating}
            />
          </label>
        </div>
        <div className="chat-composer__actions">
          <p className="subtle chat-composer__hint">
            {t(
              "Manual messages are saved immediately. AI replies use the stored narrative context and never apply canon changes without confirmation.",
            )}
          </p>
          <div className="chat-composer__buttons">
            <Button
              type="submit"
              variant="secondary"
              icon="plus"
              loading={sending}
              disabled={!active || generating || draft.trim().length === 0}
            >
              {t("Send message")}
            </Button>
            <Button
              variant="primary"
              icon="character"
              loading={generating}
              disabled={!active || sending || !aiConfigured}
              onClick={() => void handleGenerate()}
            >
              {draft.trim().length > 0 ? t("Send and generate AI reply") : t("Generate AI reply")}
            </Button>
          </div>
        </div>
      </form>

      {confirming !== null ? (
        <FormDialog
          open
          title={t("Confirm canon changes")}
          description={t(
            "Confirming applies every proposed change to the stored canon of this world. This is the explicit confirmation step; nothing has been applied yet.",
          )}
          submitLabel={t("Apply canon changes")}
          size="lg"
          onClose={() => setConfirming(null)}
          onSubmit={() => handleConfirm(confirming)}
        >
          <InlineNotice tone="warning" title={t("Review before applying")}>
            {t("Characters, stories and world canon will be updated in one transaction.")}
          </InlineNotice>
          <div>
            <p className="eyebrow">{t("Proposal summary")}</p>
            <p className="editorial confirm-proposal__summary">{confirming.summary}</p>
          </div>
          <ul className="canon-change-list">
            {confirming.changes.map((change, index) => (
              <CanonChangeItem
                key={`${confirming.id}-${index}`}
                change={change}
                characterNames={characterNames}
                storyNames={storyNames}
              />
            ))}
          </ul>
        </FormDialog>
      ) : null}
    </section>
  );
}

function NewConversationDialog({
  characters,
  stories,
  defaultCharacterId,
  onClose,
  onCreated,
}: {
  readonly characters: readonly CharacterDto[];
  readonly stories: readonly StoryDto[];
  readonly defaultCharacterId: string;
  readonly onClose: () => void;
  readonly onCreated: (conversation: ConversationDto) => void;
}) {
  const app = useApp();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [characterId, setCharacterId] = useState(defaultCharacterId);
  const [storyId, setStoryId] = useState("");
  const [scene, setScene] = useState("");

  async function submit(): Promise<FormSubmitResult> {
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      return { ok: false, message: t("A conversation title is required.") };
    }
    if (characterId.length === 0) {
      return { ok: false, message: t("Select a character for the conversation.") };
    }
    if (app.selectedWorldId === null) {
      return { ok: false, message: t("No world selected") };
    }
    try {
      const created = await app.client.createConversation({
        worldId: app.selectedWorldId,
        characterId,
        storyId: storyId.length > 0 ? storyId : null,
        title: trimmedTitle,
        scene: scene.trim(),
      });
      toast.notify({
        tone: "success",
        title: t("Conversation created"),
        description: created.title,
      });
      onCreated(created);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("New conversation")}
      description={t(
        "Conversations are bound to the selected world, a character and an optional story. You can create multiple conversations for the same character.",
      )}
      submitLabel={t("Create conversation")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Title")}</span>
        <input
          className="input"
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={200}
          autoComplete="off"
        />
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field__label">{t("Character")}</span>
          <select
            className="select"
            name="characterId"
            value={characterId}
            onChange={(event) => setCharacterId(event.target.value)}
            required
          >
            {characters.map((character) => (
              <option key={character.id} value={character.id}>
                {character.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{t("Story (optional)")}</span>
          <select
            className="select"
            name="storyId"
            value={storyId}
            onChange={(event) => setStoryId(event.target.value)}
          >
            <option value="">{t("No story")}</option>
            {stories.map((story) => (
              <option key={story.id} value={story.id}>
                {story.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span className="field__label">{t("Scene")}</span>
        <textarea
          className="textarea"
          name="scene"
          value={scene}
          onChange={(event) => setScene(event.target.value)}
          rows={3}
          maxLength={4000}
          placeholder={t("Where and when does this conversation begin?")}
        />
      </label>
    </FormDialog>
  );
}

function EditConversationDialog({
  conversation,
  stories,
  onClose,
  onUpdated,
}: {
  readonly conversation: ConversationDto;
  readonly stories: readonly StoryDto[];
  readonly onClose: () => void;
  readonly onUpdated: (conversation: ConversationDto) => void;
}) {
  const app = useApp();
  const toast = useToast();
  const [title, setTitle] = useState(conversation.title);
  const [storyId, setStoryId] = useState(conversation.storyId ?? "");
  const [scene, setScene] = useState(conversation.scene);

  async function submit(): Promise<FormSubmitResult> {
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      return { ok: false, message: t("A conversation title is required.") };
    }
    try {
      const updated = await app.client.updateConversation(conversation.id, {
        title: trimmedTitle,
        storyId: storyId.length > 0 ? storyId : null,
        scene: scene.trim(),
        expectedVersion: conversation.version,
      });
      toast.notify({
        tone: "success",
        title: t("Conversation updated"),
        description: updated.title,
      });
      onUpdated(updated);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Edit conversation")}
      description={t("Stored record v{version}. The character and world binding stay unchanged.", {
        version: conversation.version,
      })}
      submitLabel={t("Save changes")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Title")}</span>
        <input
          className="input"
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={200}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Story (optional)")}</span>
        <select
          className="select"
          name="storyId"
          value={storyId}
          onChange={(event) => setStoryId(event.target.value)}
        >
          <option value="">{t("No story")}</option>
          {stories.map((story) => (
            <option key={story.id} value={story.id}>
              {story.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{t("Scene")}</span>
        <textarea
          className="textarea"
          name="scene"
          value={scene}
          onChange={(event) => setScene(event.target.value)}
          rows={3}
          maxLength={4000}
        />
      </label>
    </FormDialog>
  );
}

export interface ConversationsSectionProps {
  /** When set, the chat focuses on this character and opens or creates a conversation directly. */
  readonly initialCharacterId?: string | null;
  /** Optional back navigation rendered in the chat header (used by the Personajes environment). */
  readonly onBackToCatalog?: () => void;
}

export function ConversationsSection({
  initialCharacterId = null,
  onBackToCatalog,
}: ConversationsSectionProps = {}) {
  const app = useApp();
  const toast = useToast();
  const { client, selectedWorld, selectedWorldId } = app;
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [characterFilter, setCharacterFilter] = useState<string>(initialCharacterId ?? "all");
  const [query, setQuery] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const autoOpened = useRef(false);
  const [editing, setEditing] = useState<ConversationDto | null>(null);
  const [archiving, setArchiving] = useState<ConversationDto | null>(null);

  const charactersLoader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) {
        return Promise.reject(new Error("No world selected"));
      }
      return client.listCharacters(
        { worldId: selectedWorldId, includeArchived: false, limit: 100 },
        { signal },
      );
    },
    [client, selectedWorldId],
  );
  const charactersResource = useApiResource(selectedWorldId === null ? null : charactersLoader);

  const storiesLoader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) {
        return Promise.reject(new Error("No world selected"));
      }
      return client.listStories({ worldId: selectedWorldId, limit: 100 }, { signal });
    },
    [client, selectedWorldId],
  );
  const storiesResource = useApiResource(selectedWorldId === null ? null : storiesLoader);

  const conversationsLoader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) {
        return Promise.reject(new Error("No world selected"));
      }
      return client.listConversations(
        { worldId: selectedWorldId, includeArchived: false, limit: 100 },
        { signal },
      );
    },
    [client, selectedWorldId],
  );
  const conversationsResource = useApiResource(
    selectedWorldId === null ? null : conversationsLoader,
  );

  const aiLoader = useCallback((signal: AbortSignal) => client.getAiStatus({ signal }), [client]);
  const aiResource = useApiResource(aiLoader);

  const characters = useMemo(
    () =>
      charactersResource.state.status === "success"
        ? charactersResource.state.data.items.filter((character) => character.archivedAt === null)
        : [],
    [charactersResource.state],
  );
  const stories = useMemo(
    () =>
      storiesResource.state.status === "success"
        ? storiesResource.state.data.items.filter((story) => story.status !== "archived")
        : [],
    [storiesResource.state],
  );
  const allConversations =
    conversationsResource.state.status === "success" ? conversationsResource.state.data.items : [];
  const characterNames = useMemo(
    () => new Map(characters.map((character) => [character.id, character.name])),
    [characters],
  );
  const storyNames = useMemo(
    () => new Map(stories.map((story) => [story.id, story.name])),
    [stories],
  );

  useEffect(() => {
    if (conversationsResource.state.status !== "success") return;
    const items = conversationsResource.state.data.items;
    if (initialCharacterId !== null) {
      const matching = items.filter((item) => item.characterId === initialCharacterId);
      if (matching.length > 0) {
        if (
          selectedConversationId === null ||
          !matching.some((item) => item.id === selectedConversationId)
        ) {
          setSelectedConversationId(matching[0]?.id ?? null);
        }
      } else if (!autoOpened.current) {
        autoOpened.current = true;
        setNewOpen(true);
      }
      return;
    }
    if (
      selectedConversationId !== null &&
      !items.some((item) => item.id === selectedConversationId)
    ) {
      setSelectedConversationId(items[0]?.id ?? null);
    } else if (selectedConversationId === null && items.length > 0) {
      setSelectedConversationId(items[0]?.id ?? null);
    }
  }, [conversationsResource.state, initialCharacterId, selectedConversationId]);

  if (selectedWorldId === null || selectedWorld === null) {
    return (
      <div className="page" data-testid="studio-conversations">
        <PageHeader
          eyebrow={t("Studio · Roleplay")}
          title={t("Conversations")}
          description={t(
            "Persistent roleplay conversations bound to a world, a character and an optional story, with manual writing and optional AI-assisted replies.",
          )}
        />
        <NoWorldState
          hint={t(
            "Choose a world in the workspace selector, then open Conversations to chat with its characters.",
          )}
        />
      </div>
    );
  }

  const normalizedQuery = query.trim().toLowerCase();
  const visibleConversations = allConversations.filter((conversation) => {
    if (characterFilter !== "all" && conversation.characterId !== characterFilter) return false;
    if (normalizedQuery.length === 0) return true;
    const characterName = characterNames.get(conversation.characterId) ?? "";
    const storyName =
      conversation.storyId !== null ? (storyNames.get(conversation.storyId) ?? "") : "";
    return (
      conversation.title.toLowerCase().includes(normalizedQuery) ||
      conversation.scene.toLowerCase().includes(normalizedQuery) ||
      characterName.toLowerCase().includes(normalizedQuery) ||
      storyName.toLowerCase().includes(normalizedQuery)
    );
  });
  const selectedConversation =
    allConversations.find((conversation) => conversation.id === selectedConversationId) ?? null;
  const selectedCharacter =
    selectedConversation !== null
      ? (characters.find((character) => character.id === selectedConversation.characterId) ?? null)
      : null;
  const selectedStory =
    selectedConversation?.storyId !== null && selectedConversation?.storyId !== undefined
      ? (stories.find((story) => story.id === selectedConversation.storyId) ?? null)
      : null;
  const defaultCharacterId =
    characterFilter !== "all" && characters.some((item) => item.id === characterFilter)
      ? characterFilter
      : (characters[0]?.id ?? "");

  return (
    <div className="page" data-testid="studio-conversations">
      <PageHeader
        eyebrow={t("Studio · Roleplay")}
        title={t("Conversations")}
        description={t(
          "Persistent roleplay conversations bound to a world, a character and an optional story. Write manually at any time; AI replies use stored narrative context and proposed canon changes only apply after your explicit confirmation.",
        )}
        actions={
          <>
            {onBackToCatalog !== undefined ? (
              <Button variant="ghost" icon="arrowLeft" onClick={onBackToCatalog}>
                {t("Back to characters")}
              </Button>
            ) : null}
            <Button
              variant="primary"
              icon="plus"
              disabled={characters.length === 0 || selectedWorld === null}
              onClick={() => setNewOpen(true)}
            >
              {t("New conversation")}
            </Button>
          </>
        }
      />

      {charactersResource.state.status === "loading" ||
      storiesResource.state.status === "loading" ? (
        <LoadingState label={t("Loading characters and stories.")} />
      ) : null}
      {charactersResource.state.status === "error" ? (
        <ErrorState
          title={t("Characters unavailable")}
          message={charactersResource.state.error.message}
          onRetry={charactersResource.reload}
        />
      ) : null}
      {storiesResource.state.status === "error" ? (
        <ErrorState
          title={t("Stories unavailable")}
          message={storiesResource.state.error.message}
          onRetry={storiesResource.reload}
        />
      ) : null}

      {charactersResource.state.status === "success" && characters.length === 0 ? (
        <EmptyState
          title={t("No characters in this world")}
          description={t(
            "Create at least one character in Studio before starting a roleplay conversation.",
          )}
          icon="character"
          action={
            <a className="btn" data-variant="primary" href="#/studio/characters">
              <span className="btn__label">{t("Open Studio · Characters")}</span>
            </a>
          }
        />
      ) : null}

      {characters.length > 0 ? (
        <div className="chat-shell">
          <aside className="chat-sidebar" aria-label={t("Conversation list")}>
            <div className="chat-sidebar__filters">
              <label className="field">
                <span className="field__label">{t("Search conversations")}</span>
                <input
                  className="input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("Filter by title, scene or character")}
                  autoComplete="off"
                />
              </label>
              <label className="field">
                <span className="field__label">{t("Character")}</span>
                <select
                  className="select"
                  value={characterFilter}
                  onChange={(event) => setCharacterFilter(event.target.value)}
                >
                  <option value="all">{t("All characters")}</option>
                  {characters.map((character) => (
                    <option key={character.id} value={character.id}>
                      {character.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {conversationsResource.state.status === "loading" ? (
              <LoadingState label={t("Loading conversations.")} compact />
            ) : null}
            {conversationsResource.state.status === "error" ? (
              <ErrorState
                title={t("Conversations unavailable")}
                message={conversationsResource.state.error.message}
                onRetry={conversationsResource.reload}
              />
            ) : null}
            {conversationsResource.state.status === "success" ? (
              <>
                {visibleConversations.length === 0 ? (
                  <p className="subtle chat-sidebar__empty">
                    {allConversations.length === 0
                      ? t("No conversations yet in this world. Create one to start the scene.")
                      : t("No conversations match this filter.")}
                  </p>
                ) : (
                  <ul className="chat-conversation-list">
                    {visibleConversations.map((conversation) => {
                      const characterName =
                        characterNames.get(conversation.characterId) ?? t("Unknown character");
                      const storyName =
                        conversation.storyId !== null
                          ? (storyNames.get(conversation.storyId) ?? t("Unknown story"))
                          : t("No story");
                      const selected = conversation.id === selectedConversationId;
                      return (
                        <li
                          key={conversation.id}
                          className="chat-conversation"
                          data-selected={selected ? "true" : undefined}
                        >
                          <button
                            type="button"
                            className="chat-conversation__select"
                            aria-pressed={selected}
                            onClick={() => setSelectedConversationId(conversation.id)}
                          >
                            <span className="chat-conversation__title editorial">
                              {conversation.title}
                            </span>
                            <span className="chat-conversation__meta">
                              {characterName} · {storyName}
                            </span>
                            <span className="chat-conversation__meta subtle">
                              {t("Modified {time}", {
                                time: formatTimestamp(conversation.modifiedAt),
                              })}
                            </span>
                          </button>
                          <span className="chat-conversation__actions">
                            <IconButton
                              label={t("Edit conversation {title}", {
                                title: conversation.title,
                              })}
                              icon="edit"
                              size="sm"
                              tooltip={false}
                              onClick={() => setEditing(conversation)}
                            />
                            <IconButton
                              label={t("Archive conversation {title}", {
                                title: conversation.title,
                              })}
                              icon="archive"
                              size="sm"
                              tooltip={false}
                              onClick={() => setArchiving(conversation)}
                            />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {conversationsResource.state.data.total > allConversations.length ? (
                  <p className="subtle table-note">
                    {t("Showing the first {n} of {m} conversations.", {
                      n: allConversations.length,
                      m: conversationsResource.state.data.total,
                    })}
                  </p>
                ) : null}
              </>
            ) : null}
          </aside>

          <div className="chat-main">
            {conversationsResource.state.status === "loading" ? (
              <LoadingState label={t("Loading conversations.")} />
            ) : null}
            {conversationsResource.state.status === "success" && selectedConversation === null ? (
              <EmptyState
                title={t("No conversation selected")}
                description={t(
                  "Create a conversation with one of this world's characters to open the chat window.",
                )}
                icon="story"
                action={
                  <Button
                    variant="primary"
                    icon="plus"
                    disabled={characters.length === 0}
                    onClick={() => setNewOpen(true)}
                  >
                    {t("New conversation")}
                  </Button>
                }
              />
            ) : null}
            {selectedConversation !== null && selectedCharacter !== null ? (
              <ConversationThread
                key={selectedConversation.id}
                conversation={selectedConversation}
                worldName={selectedWorld.name}
                character={selectedCharacter}
                story={selectedStory}
                characters={characters}
                stories={stories}
                aiResource={aiResource}
                onReloadAi={aiResource.reload}
                onContextChanged={() => {
                  app.reloadWorkspace();
                  charactersResource.reload();
                  storiesResource.reload();
                }}
              />
            ) : null}
            {selectedConversation !== null && selectedCharacter === null ? (
              <InlineNotice tone="warning" title={t("Character unavailable")}>
                {t(
                  "The character bound to this conversation is not in the active character list for this world.",
                )}
              </InlineNotice>
            ) : null}
          </div>
        </div>
      ) : null}

      {newOpen && characters.length > 0 ? (
        <NewConversationDialog
          characters={characters}
          stories={stories}
          defaultCharacterId={defaultCharacterId}
          onClose={() => setNewOpen(false)}
          onCreated={(conversation) => {
            setNewOpen(false);
            setCharacterFilter(initialCharacterId ?? "all");
            setSelectedConversationId(conversation.id);
            conversationsResource.reload();
          }}
        />
      ) : null}
      {editing !== null ? (
        <EditConversationDialog
          conversation={editing}
          stories={stories}
          onClose={() => setEditing(null)}
          onUpdated={() => {
            setEditing(null);
            conversationsResource.reload();
          }}
        />
      ) : null}
      {archiving !== null ? (
        <ArchiveEntityDialog
          entityKind="conversation"
          entityName={archiving.title}
          onClose={() => setArchiving(null)}
          onConfirm={async () => {
            const archived = await client.archiveConversation(archiving.id);
            toast.notify({
              tone: "success",
              title: t("Conversation archived"),
              description: archived.title,
            });
            if (selectedConversationId === archived.id) {
              setSelectedConversationId(null);
            }
            setArchiving(null);
            conversationsResource.reload();
          }}
        />
      ) : null}
    </div>
  );
}

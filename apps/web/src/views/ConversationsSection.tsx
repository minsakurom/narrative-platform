import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  parseCharacterCard,
  parseQuickReplies,
  type AiGenerationDto,
  type AiStatusResponse,
  type CanonChangeDto,
  type CanonProposalDto,
  type CharacterDto,
  type ContinuityDto,
  type ConversationDto,
  type MessageDto,
  type NarrativeContextDto,
  type StoryDto,
  type WorldDto,
} from "@narrative/contracts";
import { Badge, type BadgeTone } from "../components/Badge";
import { Button } from "../components/Button";
import { CharacterPortrait } from "../components/CharacterPortrait";
import { Dialog } from "../components/Dialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormDialog, type FormSubmitResult } from "../components/FormDialog";
import { Icon } from "../components/Icon";
import { IconButton } from "../components/IconButton";
import { LoadingState } from "../components/LoadingState";
import { useToast } from "../components/Toast";
import { mutationFailureView } from "../data/outcomes";
import { useApiResource, type ApiResource } from "../data/useApiResource";
import { formatTimestamp, shortenId } from "../format";
import {
  CHAT_THEMES,
  loadChatTheme,
  saveChatTheme,
  type ChatTheme,
} from "../preferences/chatTheme";
import { useApp } from "../state/app-context";
import { ChatWorkbench } from "./ChatWorkbench";
import { ArchiveEntityDialog } from "./ManageDialogs";
import { NarrativeContextDrawer } from "./NarrativeContextDrawer";
import {
  applyMessageEdit,
  executeSlashCommand,
  readMessageSwipes,
  switchMessageVariant,
} from "./chatCommands";
import { orderContinuities } from "./continuityUi";
import { InlineNotice, NoWorldState, PageHeader } from "./shared";
import { t } from "../i18n";

const MESSAGE_PAGE_SIZE = 50;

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

function mergeChronologicalMessages(
  existing: readonly MessageDto[],
  incoming: readonly MessageDto[],
): MessageDto[] {
  const byId = new Map<string, MessageDto>();
  for (const item of existing) byId.set(item.id, item);
  for (const item of incoming) byId.set(item.id, item);
  return [...byId.values()].sort(
    (left, right) => left.sequence - right.sequence || left.id.localeCompare(right.id),
  );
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

function MessageBubble({
  message,
  character,
  canEdit,
  onUpdateMessage,
  onDeleteMessage,
}: {
  readonly message: MessageDto;
  readonly character: CharacterDto;
  readonly canEdit: boolean;
  readonly onUpdateMessage: (
    messageId: string,
    payload: { readonly content: string; readonly metadata: MessageDto["metadata"] },
  ) => Promise<boolean>;
  readonly onDeleteMessage: (messageId: string) => Promise<boolean>;
}) {
  const toast = useToast();
  const incomplete = message.metadata.incomplete === true;
  const genStatus =
    typeof message.metadata.generationStatus === "string"
      ? message.metadata.generationStatus
      : null;
  const swipeState = readMessageSwipes(message);
  const [editing, setEditing] = useState<"replace" | "append" | null>(null);
  const [editText, setEditText] = useState(message.content);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function copyMessage(): Promise<void> {
    try {
      await navigator.clipboard.writeText(message.content);
      toast.notify({ tone: "success", title: t("Message copied") });
    } catch {
      toast.notify({ tone: "error", title: t("Could not copy the message") });
    }
  }

  async function saveEdit(): Promise<void> {
    if (editing === null || busy) return;
    const trimmed = editText.trim();
    if (trimmed.length === 0) return;
    setBusy(true);
    const payload = applyMessageEdit(message, trimmed, editing);
    const ok = await onUpdateMessage(message.id, {
      content: payload.content,
      metadata: payload.metadata as MessageDto["metadata"],
    });
    setBusy(false);
    if (ok) setEditing(null);
  }

  async function swipe(direction: -1 | 1): Promise<void> {
    if (busy) return;
    const payload = switchMessageVariant(message, direction);
    if (payload === null) return;
    setBusy(true);
    await onUpdateMessage(message.id, {
      content: payload.content,
      metadata: payload.metadata as MessageDto["metadata"],
    });
    setBusy(false);
  }

  async function removeMessage(): Promise<void> {
    if (busy) return;
    setBusy(true);
    const ok = await onDeleteMessage(message.id);
    setBusy(false);
    if (ok) setConfirmDelete(false);
  }

  return (
    <article
      className="chat-message"
      data-role={message.role}
      data-incomplete={incomplete ? "true" : undefined}
      data-testid="conversation-message"
    >
      {message.role === "assistant" ? (
        <div className="chat-message__avatar">
          <CharacterPortrait character={character} size="sm" />
        </div>
      ) : null}
      <div className="chat-message__body">
        <header className="chat-message__meta">
          <span className="chat-message__author">{message.authorName}</span>
          {incomplete ? (
            <Badge tone="terracotta">
              {genStatus === "cancelled" ? t("Cancelled partial") : t("Incomplete reply")}
            </Badge>
          ) : null}
          <span className="mono subtle">{t("seq {sequence}", { sequence: message.sequence })}</span>
          <time className="subtle" dateTime={message.createdAt}>
            {formatTimestamp(message.createdAt)}
          </time>
        </header>
        {editing !== null ? (
          <div className="chat-message__editor">
            <textarea
              className="textarea"
              aria-label={
                editing === "append" ? t("New message variant") : t("Edit message content")
              }
              value={editText}
              onChange={(event) => setEditText(event.target.value)}
              rows={4}
              maxLength={16_000}
              disabled={busy}
            />
            <div className="chat-message__actions">
              <Button
                variant="primary"
                size="sm"
                loading={busy}
                disabled={editText.trim().length === 0}
                onClick={() => void saveEdit()}
              >
                {editing === "append" ? t("Save variant") : t("Save message")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setEditing(null);
                  setEditText(message.content);
                }}
              >
                {t("Cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <p className="chat-message__content">{message.content}</p>
        )}
        {swipeState.swipes.length > 1 ? (
          <div className="chat-message__swipes" data-testid="message-variants">
            <Button
              variant="ghost"
              size="sm"
              aria-label={t("Previous variant")}
              disabled={busy || swipeState.index <= 0}
              onClick={() => void swipe(-1)}
            >
              ‹
            </Button>
            <span className="mono subtle">
              {t("Variant {current}/{total}", {
                current: swipeState.index + 1,
                total: swipeState.swipes.length,
              })}
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label={t("Next variant")}
              disabled={busy || swipeState.index >= swipeState.swipes.length - 1}
              onClick={() => void swipe(1)}
            >
              ›
            </Button>
          </div>
        ) : null}
        <footer className="chat-message__actions">
          <Button variant="ghost" size="sm" icon="copy" onClick={() => void copyMessage()}>
            {t("Copy")}
          </Button>
          {canEdit && editing === null ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                icon="edit"
                disabled={busy}
                onClick={() => {
                  setEditText(message.content);
                  setEditing("replace");
                }}
              >
                {t("Edit message")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon="plus"
                disabled={busy}
                onClick={() => {
                  setEditText(message.content);
                  setEditing("append");
                }}
              >
                {t("New variant")}
              </Button>
              {confirmDelete ? (
                <>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={busy}
                    onClick={() => void removeMessage()}
                  >
                    {t("Confirm delete message")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => setConfirmDelete(false)}
                  >
                    {t("Keep message")}
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  icon="close"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                >
                  {t("Delete message")}
                </Button>
              )}
            </>
          ) : null}
        </footer>
      </div>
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

interface StreamingState {
  readonly generationId: string | null;
  readonly transport: "stream" | "non_stream" | null;
  readonly content: string;
}

function ConversationThread({
  conversation,
  world,
  worldName,
  continuity,
  continuities,
  character,
  story,
  characters,
  stories,
  aiResource,
  chatTheme,
  onChatThemeChange,
  onSwitchContinuity,
  onReloadAi,
  onContextChanged,
  onEditConversation,
  onArchiveConversation,
  onRestoreConversation,
  onDeleteConversation,
  onConversationUpdated,
  onWorldUpdated,
}: {
  readonly conversation: ConversationDto;
  readonly world: WorldDto;
  readonly worldName: string;
  readonly continuity: ContinuityDto | null;
  readonly continuities: readonly ContinuityDto[];
  readonly character: CharacterDto;
  readonly story: StoryDto | null;
  readonly characters: readonly CharacterDto[];
  readonly stories: readonly StoryDto[];
  readonly aiResource: ApiResource<AiStatusResponse>;
  readonly chatTheme: ChatTheme;
  readonly onChatThemeChange: (theme: ChatTheme) => void;
  readonly onSwitchContinuity: (continuityId: string) => void;
  readonly onReloadAi: () => void;
  readonly onContextChanged: () => void;
  readonly onEditConversation: (conversation: ConversationDto) => void;
  readonly onArchiveConversation: (conversation: ConversationDto) => void;
  readonly onRestoreConversation: (conversation: ConversationDto) => void;
  readonly onDeleteConversation: (conversation: ConversationDto) => void;
  readonly onConversationUpdated: (conversation: ConversationDto) => void;
  readonly onWorldUpdated: (world: WorldDto) => void;
}) {
  const app = useApp();
  const toast = useToast();
  const active = conversation.status !== "archived" && conversation.archivedAt === null;

  const [draft, setDraft] = useState("");
  const [role, setRole] = useState<"user" | "assistant">("user");
  const [sending, setSending] = useState(false);
  const [streaming, setStreaming] = useState<StreamingState | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<CanonProposalDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [commandNotice, setCommandNotice] = useState<string | null>(null);
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [greetingBusy, setGreetingBusy] = useState(false);
  const [proposalsOpen, setProposalsOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [contextData, setContextData] = useState<NarrativeContextDto | null>(null);
  const [contextLoading, setContextLoading] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);
  const characterCard = useMemo(() => parseCharacterCard(character.metadata), [character.metadata]);
  const quickReplies = useMemo(
    () => parseQuickReplies(conversation.metadata),
    [conversation.metadata],
  );

  const [messages, setMessages] = useState<MessageDto[]>([]);
  const [messagesTotal, setMessagesTotal] = useState(0);
  const [loadedFromLatestCount, setLoadedFromLatestCount] = useState(0);
  const [messagesStatus, setMessagesStatus] = useState<"loading" | "success" | "error">("loading");
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [nearBottom, setNearBottom] = useState(true);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const pendingPrependScrollRef = useRef<number | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const nearBottomRef = useRef(true);

  const loadLatestMessages = useCallback(
    async (signal?: AbortSignal): Promise<void> => {
      try {
        const res = await app.client.listConversationMessages(
          conversation.id,
          { limit: MESSAGE_PAGE_SIZE, offset: 0, order: "desc" },
          signal ? { signal } : {},
        );
        const latestChronological = [...res.items].reverse();
        setMessages((prev) => mergeChronologicalMessages(prev, latestChronological));
        setMessagesTotal(res.total);
        setLoadedFromLatestCount((prev) => Math.max(prev, latestChronological.length));
        setMessagesStatus("success");
        setMessagesError(null);
      } catch (error) {
        if (signal?.aborted) return;
        setMessagesError(mutationFailureView(error).message);
        setMessagesStatus((prev) => (prev === "success" ? "success" : "error"));
      }
    },
    [app.client, conversation.id],
  );

  useEffect(() => {
    const controller = new AbortController();
    setMessages([]);
    setMessagesTotal(0);
    setLoadedFromLatestCount(0);
    setMessagesStatus("loading");
    setMessagesError(null);
    setContextData(null);
    setContextError(null);
    void loadLatestMessages(controller.signal);
    return () => {
      controller.abort();
      streamAbortRef.current?.abort();
    };
  }, [conversation.id, loadLatestMessages]);

  const proposalsLoader = useCallback(
    (signal: AbortSignal) =>
      app.client.listConversationProposals(conversation.id, { limit: 20 }, { signal }),
    [app.client, conversation.id],
  );
  const proposals = useApiResource(proposalsLoader);

  const generationsLoader = useCallback(
    (signal: AbortSignal) =>
      app.client.listConversationGenerations(conversation.id, { limit: 5 }, { signal }),
    [app.client, conversation.id],
  );
  const generations = useApiResource(generationsLoader);

  const loadContext = useCallback(async (): Promise<void> => {
    if (!active) return;
    setContextLoading(true);
    setContextError(null);
    try {
      const dto = await app.client.getConversationContext(conversation.id);
      setContextData(dto);
    } catch (error) {
      setContextError(mutationFailureView(error).message);
    } finally {
      setContextLoading(false);
    }
  }, [active, app.client, conversation.id]);

  useEffect(() => {
    if (contextOpen && active) {
      void loadContext();
    }
  }, [contextOpen, active, loadContext]);

  const characterNames = useMemo(
    () => new Map(characters.map((item) => [item.id, item.name])),
    [characters],
  );
  const storyNames = useMemo(() => new Map(stories.map((item) => [item.id, item.name])), [stories]);
  const aiStatus = aiResource.state.status === "success" ? aiResource.state.data : null;
  const aiConfigured = aiStatus?.configured === true;
  const proposalItems = proposals.state.status === "success" ? proposals.state.data.items : [];
  const pendingCount = proposalItems.filter((proposal) => proposal.status === "pending").length;
  const latestGeneration: AiGenerationDto | null =
    generations.state.status === "success" ? (generations.state.data.items[0] ?? null) : null;
  const showInterruptedNotice =
    streaming === null &&
    latestGeneration !== null &&
    (latestGeneration.status === "interrupted" || latestGeneration.status === "failed");

  const hasOlderMessages = messages.length < messagesTotal;

  useLayoutEffect(() => {
    const container = messagesContainerRef.current;
    if (container === null) return;
    if (pendingPrependScrollRef.current !== null) {
      const previousHeight = pendingPrependScrollRef.current;
      pendingPrependScrollRef.current = null;
      container.scrollTop += container.scrollHeight - previousHeight;
      return;
    }
    if (nearBottomRef.current) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length, streaming?.content]);

  function handleMessagesScroll(): void {
    const container = messagesContainerRef.current;
    if (container === null) return;
    const distance = container.scrollHeight - container.scrollTop - container.clientHeight;
    const isNear = distance <= 72;
    nearBottomRef.current = isNear;
    setNearBottom(isNear);
  }

  function scrollToLatest(): void {
    const container = messagesContainerRef.current;
    if (container === null) return;
    nearBottomRef.current = true;
    setNearBottom(true);
    container.scrollTop = container.scrollHeight;
  }

  async function handleLoadOlder(): Promise<void> {
    if (loadingOlder || !hasOlderMessages) return;
    const container = messagesContainerRef.current;
    if (container !== null) {
      pendingPrependScrollRef.current = container.scrollHeight;
    }
    setLoadingOlder(true);
    try {
      const res = await app.client.listConversationMessages(conversation.id, {
        limit: MESSAGE_PAGE_SIZE,
        offset: loadedFromLatestCount,
        order: "desc",
      });
      const olderChronological = [...res.items].reverse();
      setMessages((prev) => mergeChronologicalMessages(olderChronological, prev));
      setLoadedFromLatestCount((prev) => prev + olderChronological.length);
      setMessagesTotal(res.total);
    } catch (error) {
      pendingPrependScrollRef.current = null;
      setActionError(mutationFailureView(error).message);
    } finally {
      setLoadingOlder(false);
    }
  }

  function reportError(error: unknown): void {
    setActionError(mutationFailureView(error).message);
  }

  async function syncConversationAfterMutation(): Promise<void> {
    try {
      const fresh = await app.client.getConversation(conversation.id);
      onConversationUpdated(fresh);
    } catch {
      // The conversation list reload remains authoritative if this refresh fails.
    }
  }

  async function sendMessageContent(
    content: string,
    messageRole: "user" | "assistant",
  ): Promise<boolean> {
    if (!active || sending || streaming !== null) return false;
    setSending(true);
    setActionError(null);
    nearBottomRef.current = true;
    setNearBottom(true);
    try {
      await app.client.appendConversationMessage(conversation.id, {
        role: messageRole,
        ...(messageRole === "assistant" ? { authorName: character.name } : {}),
        content,
      });
      await loadLatestMessages();
      onContextChanged();
      if (contextOpen) void loadContext();
      await syncConversationAfterMutation();
      return true;
    } catch (error) {
      reportError(error);
      return false;
    } finally {
      setSending(false);
    }
  }

  async function handleSend(event?: FormEvent): Promise<void> {
    event?.preventDefault();
    const content = draft.trim();
    if (content.length === 0) {
      setActionError(t("Write a message before sending."));
      return;
    }
    if (!active || sending || streaming !== null) return;
    const command = executeSlashCommand(content);
    if (command !== null) {
      setActionError(null);
      if (command.kind === "notice") {
        setCommandNotice(command.message);
        return;
      }
      if (command.kind === "clear") {
        setDraft("");
        setCommandNotice(t("Composer cleared."));
        return;
      }
      setCommandNotice(null);
      const sent = await sendMessageContent(command.content, command.role);
      if (sent) setDraft("");
      return;
    }
    setCommandNotice(null);
    const sent = await sendMessageContent(content, role);
    if (sent) setDraft("");
  }

  async function handleUpdateMessage(
    messageId: string,
    payload: { readonly content: string; readonly metadata: MessageDto["metadata"] },
  ): Promise<boolean> {
    if (!active || sending || streaming !== null) return false;
    setActionError(null);
    try {
      const updated = await app.client.updateConversationMessage(
        conversation.id,
        messageId,
        payload,
      );
      setMessages((prev) => prev.map((message) => (message.id === messageId ? updated : message)));
      onContextChanged();
      if (contextOpen) void loadContext();
      await syncConversationAfterMutation();
      return true;
    } catch (error) {
      reportError(error);
      return false;
    }
  }

  async function handleDeleteMessage(messageId: string): Promise<boolean> {
    if (!active || sending || streaming !== null) return false;
    setActionError(null);
    try {
      await app.client.deleteConversationMessage(conversation.id, messageId);
      setMessages((prev) => prev.filter((message) => message.id !== messageId));
      setMessagesTotal((prev) => Math.max(0, prev - 1));
      proposals.reload();
      onContextChanged();
      if (contextOpen) void loadContext();
      await syncConversationAfterMutation();
      return true;
    } catch (error) {
      reportError(error);
      return false;
    }
  }

  async function handleInsertGreeting(): Promise<void> {
    if (!active || greetingBusy || sending || streaming !== null) return;
    const greeting = characterCard.firstMessage.trim();
    if (greeting.length === 0) return;
    setGreetingBusy(true);
    setActionError(null);
    nearBottomRef.current = true;
    setNearBottom(true);
    try {
      const created = await app.client.appendConversationMessage(conversation.id, {
        role: "assistant",
        authorName: character.name,
        content: greeting,
      });
      setMessages((prev) => mergeChronologicalMessages(prev, [created]));
      setMessagesTotal((prev) => prev + 1);
      setLoadedFromLatestCount((prev) => prev + 1);
      onContextChanged();
      if (contextOpen) void loadContext();
      await syncConversationAfterMutation();
    } catch (error) {
      reportError(error);
    } finally {
      setGreetingBusy(false);
    }
  }

  async function handleQuickReply(content: string): Promise<void> {
    if (!active || sending || streaming !== null) return;
    if (content.trimStart().startsWith("/")) {
      const outcome = executeSlashCommand(content);
      if (outcome === null) return;
      if (outcome.kind === "notice") {
        setCommandNotice(outcome.message);
        return;
      }
      if (outcome.kind === "clear") {
        setDraft("");
        setCommandNotice(t("Composer cleared."));
        return;
      }
      setCommandNotice(null);
      await sendMessageContent(outcome.content, outcome.role);
      return;
    }
    setCommandNotice(null);
    setDraft(content);
  }

  async function handleGenerate(): Promise<void> {
    if (!active || !aiConfigured || sending || streaming !== null) return;
    const pendingDraft = draft.trim();
    const abortController = new AbortController();
    streamAbortRef.current = abortController;
    setActionError(null);
    nearBottomRef.current = true;
    setNearBottom(true);
    setStreaming({ generationId: null, transport: null, content: "" });
    if (pendingDraft.length > 0) {
      setDraft("");
    }

    try {
      const terminal = await app.client.streamConversationReply(
        conversation.id,
        pendingDraft.length > 0 ? { content: pendingDraft } : {},
        {
          onStart: (evt) => {
            setStreaming({
              generationId: evt.generation.id,
              transport: evt.transport,
              content: "",
            });
            void loadLatestMessages();
          },
          onDelta: (evt) => {
            setStreaming((prev) =>
              prev === null
                ? { generationId: evt.generationId, transport: "stream", content: evt.content }
                : { ...prev, content: evt.content },
            );
          },
          onDone: (evt) => {
            if (evt.proposal !== null) {
              setProposalsOpen(true);
              toast.notify({
                tone: "info",
                title: t("Canon proposal ready for review"),
                description: t(
                  "The AI reply was saved. Review the proposed canon changes and confirm them explicitly before they are applied.",
                ),
              });
            }
          },
          onCancelled: () => {
            toast.notify({
              tone: "info",
              title: t("Generation cancelled"),
              description: t(
                "Any streamed reply fragment has been saved without duplicating messages.",
              ),
            });
          },
          onError: (evt) => {
            setActionError(evt.message);
          },
        },
        { signal: abortController.signal },
      );

      await loadLatestMessages();
      proposals.reload();
      generations.reload();
      onContextChanged();
      if (contextOpen) void loadContext();
      await syncConversationAfterMutation();

      if (terminal === null && !abortController.signal.aborted) {
        setActionError(t("The AI reply stream ended unexpectedly."));
      }
    } catch (error) {
      if (!abortController.signal.aborted) {
        reportError(error);
      }
      await loadLatestMessages();
      generations.reload();
    } finally {
      if (streamAbortRef.current === abortController) {
        streamAbortRef.current = null;
      }
      setStreaming(null);
      setCancelling(false);
    }
  }

  async function handleCancelGeneration(): Promise<void> {
    if (streaming === null || cancelling) return;
    setCancelling(true);
    const generationId = streaming.generationId;
    try {
      if (generationId !== null) {
        await app.client.cancelGeneration(conversation.id, generationId);
      }
    } catch {
      // Fall through to client abort so the UI never hangs
    } finally {
      streamAbortRef.current?.abort();
      await loadLatestMessages();
      generations.reload();
      setStreaming(null);
      setCancelling(false);
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key !== "Enter" || event.shiftKey || event.altKey) return;
    if (event.ctrlKey || event.metaKey) {
      if (active && aiConfigured && !sending && streaming === null) {
        event.preventDefault();
        void handleGenerate();
      }
      return;
    }
    if (draft.trim().length > 0 && active && !sending && streaming === null) {
      event.preventDefault();
      void handleSend();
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
      if (contextOpen) void loadContext();
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <div
      className="chat-workbench-layout"
      data-chat-theme={chatTheme}
      data-workbench={workbenchOpen ? "true" : undefined}
    >
      <section
        className="chat-panel"
        aria-label={t("Conversation {title}", { title: conversation.title })}
      >
        <header className="chat-panel__header">
          <div className="chat-panel__identity">
            <CharacterPortrait character={character} size="md" />
            <div className="chat-panel__heading">
              <p className="eyebrow">{t("Roleplay conversation")}</p>
              <h2 className="editorial">{conversation.title}</h2>
              <p className="chat-panel__context subtle">
                {t("World context")}: <strong>{worldName}</strong> · {t("Character")}:{" "}
                <strong>{character.name}</strong> · {t("Story")}:{" "}
                <strong>{story?.name ?? t("None")}</strong>
              </p>
              <p className="chat-panel__context subtle" data-testid="active-continuity">
                {t("Narrative reality")}:{" "}
                <strong>{continuity?.name ?? shortenId(conversation.continuityId)}</strong> ·{" "}
                {continuity !== null
                  ? continuity.type === "main"
                    ? t("Main reality")
                    : t("Branch reality ({type})", { type: t(continuity.type) })
                  : t("Continuity record pending")}
                {continuity !== null && continuity.status !== "active"
                  ? ` · ${t(continuity.status)}`
                  : ""}
              </p>
              {continuity !== null ? (
                <p className="chat-panel__context subtle" data-testid="active-continuity-policy">
                  {t("Memory policy")}:{" "}
                  {t("Individual {state}", {
                    state: continuity.memoryPolicy.individualMemory ? t("on") : t("off"),
                  })}{" "}
                  ·{" "}
                  {t("Collective {state}", {
                    state: continuity.memoryPolicy.collectiveMemory ? t("on") : t("off"),
                  })}{" "}
                  ·{" "}
                  {t("Cross-conversation {state}", {
                    state: continuity.memoryPolicy.crossConversationRetrieval ? t("on") : t("off"),
                  })}
                </p>
              ) : null}
            </div>
          </div>
          <div className="chat-panel__controls">
            <div className="badge-row">
              <Badge tone={active ? "sage" : "terracotta"}>{t(conversation.status)}</Badge>
              {continuity !== null ? (
                <Badge tone={continuity.type === "main" ? "sage" : "bronze"}>
                  {continuity.type === "main"
                    ? t("Main reality")
                    : t("Branch reality ({type})", { type: t(continuity.type) })}
                </Badge>
              ) : null}
              <Badge>
                {t("record v")}
                {conversation.version}
              </Badge>
              {aiStatus !== null && aiStatus.configured ? (
                <Badge tone="bronze">{aiStatus.model ?? t("Configured")}</Badge>
              ) : (
                <Badge tone="neutral">{t("Manual mode")}</Badge>
              )}
            </div>
            <div className="row-actions">
              <label className="field chat-theme-switch">
                <span className="field__label">{t("Chat theme")}</span>
                <select
                  className="select"
                  name="chatTheme"
                  aria-label={t("Chat theme")}
                  value={chatTheme}
                  onChange={(event) => onChatThemeChange(event.target.value as ChatTheme)}
                >
                  {CHAT_THEMES.map((theme) => (
                    <option key={theme} value={theme}>
                      {t(theme)}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                variant={workbenchOpen ? "secondary" : "ghost"}
                size="sm"
                icon="character"
                aria-expanded={workbenchOpen}
                onClick={() => setWorkbenchOpen((open) => !open)}
              >
                {workbenchOpen ? t("Hide workbench") : t("Workbench")}
              </Button>
              {continuities.length > 0 ? (
                <label className="field chat-continuity-switch">
                  <span className="field__label">{t("Change continuity")}</span>
                  <select
                    className="select"
                    name="threadContinuity"
                    aria-label={t("Change continuity")}
                    value={conversation.continuityId}
                    onChange={(event) => onSwitchContinuity(event.target.value)}
                  >
                    {continuities.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {t(item.type)}
                        {item.status === "archived" ? ` · ${t("archived")}` : ""}
                      </option>
                    ))}
                    {!continuities.some((item) => item.id === conversation.continuityId) ? (
                      <option value={conversation.continuityId}>
                        {shortenId(conversation.continuityId)}
                      </option>
                    ) : null}
                  </select>
                </label>
              ) : null}
              {active ? (
                <Button
                  variant={contextOpen ? "secondary" : "ghost"}
                  size="sm"
                  icon="layers"
                  onClick={() => setContextOpen((open) => !open)}
                >
                  {contextOpen ? t("Hide context") : t("Context & memory")}
                </Button>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                icon="edit"
                onClick={() => onEditConversation(conversation)}
              >
                {t("Edit")}
              </Button>
              {active ? (
                <Button
                  variant="ghost"
                  size="sm"
                  icon="archive"
                  onClick={() => onArchiveConversation(conversation)}
                >
                  {t("Archive (verb)")}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  icon="refresh"
                  onClick={() => onRestoreConversation(conversation)}
                >
                  {t("Restore")}
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                icon="close"
                onClick={() => onDeleteConversation(conversation)}
              >
                {t("Delete")}
              </Button>
            </div>
          </div>
        </header>

        {conversation.scene.length > 0 ? (
          <div className="chat-scene">
            <p className="eyebrow">{t("Scene")}</p>
            <p>{conversation.scene}</p>
          </div>
        ) : null}

        {contextOpen && active ? (
          <NarrativeContextDrawer
            context={contextData}
            loading={contextLoading}
            error={contextError}
            characterNames={characterNames}
            storyNames={storyNames}
            onRefresh={() => void loadContext()}
          />
        ) : null}

        {!active ? (
          <InlineNotice tone="warning" title={t("Archived conversation")}>
            {t(
              "This conversation is archived and excluded from narrative memory retrieval. Restore it to continue chatting or recover history.",
            )}
          </InlineNotice>
        ) : null}

        {showInterruptedNotice && latestGeneration !== null ? (
          <InlineNotice
            tone="warning"
            title={
              latestGeneration.status === "interrupted"
                ? t("Previous AI generation was interrupted")
                : t("Last AI generation did not complete")
            }
          >
            <p>
              {latestGeneration.errorMessage ??
                t(
                  "The previous reply stopped before completing. Any saved fragment remains preserved in the thread.",
                )}
            </p>
            {active && aiConfigured ? (
              <Button variant="secondary" size="sm" onClick={() => void handleGenerate()}>
                {t("Retry AI reply")}
              </Button>
            ) : null}
          </InlineNotice>
        ) : null}

        <div
          className="chat-messages"
          ref={messagesContainerRef}
          onScroll={handleMessagesScroll}
          aria-live="polite"
        >
          {hasOlderMessages ? (
            <div className="chat-messages__older">
              <Button
                variant="ghost"
                size="sm"
                loading={loadingOlder}
                onClick={() => void handleLoadOlder()}
              >
                {t("Load older messages ({remaining} remaining)", {
                  remaining: messagesTotal - messages.length,
                })}
              </Button>
            </div>
          ) : null}
          {messagesStatus === "loading" ? (
            <LoadingState label={t("Loading messages.")} compact />
          ) : null}
          {messagesStatus === "error" && messagesError !== null ? (
            <ErrorState
              title={t("Messages unavailable")}
              message={messagesError}
              onRetry={() => void loadLatestMessages()}
            />
          ) : null}
          {messagesStatus === "success" && messages.length === 0 && streaming === null ? (
            <p className="chat-messages__empty subtle">
              {t(
                "No messages yet. Start the scene by writing as yourself or as the character; manual roleplay writing does not require AI.",
              )}
            </p>
          ) : null}
          {messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              character={character}
              canEdit={active && !sending && streaming === null}
              onUpdateMessage={handleUpdateMessage}
              onDeleteMessage={handleDeleteMessage}
            />
          ))}
          {streaming !== null ? (
            <article
              className="chat-message chat-message--streaming"
              data-role="assistant"
              data-testid="conversation-streaming-message"
            >
              <div className="chat-message__avatar">
                <CharacterPortrait character={character} size="sm" />
              </div>
              <div className="chat-message__body">
                <header className="chat-message__meta">
                  <span className="chat-message__author">{character.name}</span>
                  <Badge tone="bronze" dot>
                    {streaming.transport === "non_stream"
                      ? t("Waiting for reply")
                      : t("Streaming reply")}
                  </Badge>
                </header>
                <p className="chat-message__content">
                  {streaming.content.length > 0
                    ? streaming.content
                    : t("Contacting active AI provider…")}
                </p>
              </div>
            </article>
          ) : null}
        </div>

        {!nearBottom ? (
          <div className="chat-jump-row">
            <Button variant="secondary" size="sm" onClick={scrollToLatest}>
              {t("Jump to latest")}
            </Button>
          </div>
        ) : null}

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
            <div className="row-actions">
              {proposals.state.status === "success" ? (
                <Button variant="ghost" size="sm" icon="refresh" onClick={proposals.reload}>
                  {t("Refresh")}
                </Button>
              ) : null}
              <Button variant="ghost" size="sm" onClick={() => setProposalsOpen((open) => !open)}>
                {proposalsOpen || pendingCount > 0 ? t("Collapse") : t("Show proposals")}
              </Button>
            </div>
          </div>
          {proposalsOpen || pendingCount > 0 ? (
            <>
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
            </>
          ) : null}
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
                "Model {model} uses layered character, world, canon and non-canon narrative memory. Proposed canon edits stay pending until you confirm them.",
                { model: aiStatus.model ?? "unknown" },
              )}
            </InlineNotice>
          ) : null}
          {aiStatus !== null && !aiStatus.configured ? (
            <InlineNotice tone="info" title={t("AI reply generation is not configured")}>
              {t(
                "Manual roleplay writing remains available. Configure an AI provider in Settings → AI to enable AI-assisted replies.",
              )}
            </InlineNotice>
          ) : null}
        </div>

        {actionError !== null ? (
          <InlineNotice tone="error" title={t("Conversation action failed")}>
            {actionError}
          </InlineNotice>
        ) : null}

        {commandNotice !== null ? (
          <InlineNotice tone="info" title={t("Command")}>
            {commandNotice}
          </InlineNotice>
        ) : null}

        {quickReplies.length > 0 ? (
          <div className="chat-quick-replies" aria-label={t("Quick replies")}>
            <p className="eyebrow">{t("Quick replies")}</p>
            <div className="chat-quick-replies__buttons">
              {quickReplies.map((reply) => (
                <Button
                  key={reply.id}
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!active || sending || streaming !== null}
                  onClick={() => void handleQuickReply(reply.content)}
                >
                  {reply.label}
                </Button>
              ))}
            </div>
          </div>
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
                disabled={!active || sending || streaming !== null}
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
                onKeyDown={handleComposerKeyDown}
                rows={4}
                maxLength={16_000}
                placeholder={t("Write the next line of the scene...")}
                disabled={!active || sending || streaming !== null}
              />
            </label>
          </div>
          <div className="chat-composer__actions">
            <p className="subtle chat-composer__hint">
              {t(
                "Enter sends manually · Shift+Enter inserts a new line · Ctrl+Enter sends and requests AI reply.",
              )}
            </p>
            <div className="chat-composer__buttons">
              <Button
                type="submit"
                variant="secondary"
                icon="plus"
                loading={sending}
                disabled={!active || streaming !== null || draft.trim().length === 0}
              >
                {t("Send message")}
              </Button>
              {streaming !== null ? (
                <Button
                  variant="danger"
                  icon="close"
                  loading={cancelling}
                  onClick={() => void handleCancelGeneration()}
                >
                  {t("Cancel generation")}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  icon="character"
                  disabled={!active || sending || !aiConfigured}
                  onClick={() => void handleGenerate()}
                >
                  {draft.trim().length > 0
                    ? t("Send and generate AI reply")
                    : t("Generate AI reply")}
                </Button>
              )}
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
      {workbenchOpen ? (
        <ChatWorkbench
          conversation={conversation}
          character={character}
          world={world}
          active={active}
          hasMessages={messagesTotal > 0 || messages.length > 0}
          greetingBusy={greetingBusy}
          onInsertGreeting={() => void handleInsertGreeting()}
          onConversationUpdated={onConversationUpdated}
          onWorldUpdated={onWorldUpdated}
        />
      ) : null}
    </div>
  );
}

function NewConversationDialog({
  characters,
  stories,
  continuities,
  defaultCharacterId,
  defaultContinuityId,
  onClose,
  onCreated,
}: {
  readonly characters: readonly CharacterDto[];
  readonly stories: readonly StoryDto[];
  readonly continuities: readonly ContinuityDto[];
  readonly defaultCharacterId: string;
  readonly defaultContinuityId: string;
  readonly onClose: () => void;
  readonly onCreated: (conversation: ConversationDto) => void;
}) {
  const app = useApp();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [characterId, setCharacterId] = useState(defaultCharacterId);
  const [continuityId, setContinuityId] = useState(defaultContinuityId);
  const [storyId, setStoryId] = useState("");
  const [scene, setScene] = useState("");
  const [insertGreeting, setInsertGreeting] = useState(true);
  const activeContinuities = continuities.filter((continuity) => continuity.status === "active");
  const selectedCharacter = characters.find((character) => character.id === characterId) ?? null;
  const selectedCard =
    selectedCharacter !== null ? parseCharacterCard(selectedCharacter.metadata) : null;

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
    if (continuityId.length === 0) {
      return { ok: false, message: t("Select an active continuity for the conversation.") };
    }
    try {
      let created = await app.client.createConversation({
        worldId: app.selectedWorldId,
        continuityId,
        characterId,
        storyId: storyId.length > 0 ? storyId : null,
        title: trimmedTitle,
        scene: scene.trim(),
      });
      if (
        insertGreeting &&
        selectedCharacter !== null &&
        selectedCard !== null &&
        selectedCard.firstMessage.length > 0
      ) {
        try {
          await app.client.appendConversationMessage(created.id, {
            role: "assistant",
            authorName: selectedCharacter.name,
            content: selectedCard.firstMessage,
          });
          created = await app.client.getConversation(created.id);
        } catch {
          // The conversation exists; the greeting can still be inserted from the workbench.
        }
      }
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
      <label className="field">
        <span className="field__label">{t("Narrative continuity")}</span>
        <select
          className="select"
          name="continuityId"
          value={continuityId}
          onChange={(event) => setContinuityId(event.target.value)}
          required
        >
          {activeContinuities.map((continuity) => (
            <option key={continuity.id} value={continuity.id}>
              {continuity.name} · {t(continuity.type)}
            </option>
          ))}
        </select>
        <span className="field__hint">
          {t("Conversations stay inside their continuity; history is never shared silently.")}
        </span>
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
      {selectedCard !== null && selectedCard.firstMessage.length > 0 ? (
        <label className="toggle-field">
          <input
            type="checkbox"
            name="insertGreeting"
            checked={insertGreeting}
            onChange={(event) => setInsertGreeting(event.target.checked)}
          />
          <span>
            <span className="toggle-field__label">{t("Start with character greeting")}</span>
          </span>
        </label>
      ) : null}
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
  const { client, selectedWorldId } = app;
  const [chatTheme, setChatTheme] = useState<ChatTheme>(() =>
    loadChatTheme(typeof window === "undefined" ? null : window.localStorage),
  );
  const [worldOverride, setWorldOverride] = useState<WorldDto | null>(null);
  const [conversationOverrides, setConversationOverrides] = useState<
    Readonly<Record<string, ConversationDto>>
  >({});
  const selectedWorld =
    app.selectedWorld !== null &&
    worldOverride !== null &&
    worldOverride.id === app.selectedWorld.id &&
    worldOverride.version >= app.selectedWorld.version
      ? worldOverride
      : app.selectedWorld;

  function handleChatThemeChange(theme: ChatTheme): void {
    setChatTheme(theme);
    if (typeof window !== "undefined") {
      saveChatTheme(window.localStorage, theme);
    }
  }

  useEffect(() => {
    setWorldOverride(null);
    setConversationOverrides({});
  }, [selectedWorldId]);

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [characterFilter, setCharacterFilter] = useState<string>(initialCharacterId ?? "all");
  const [continuityFilter, setContinuityFilter] = useState<string>("all");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [query, setQuery] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [newContinuityId, setNewContinuityId] = useState<string | null>(null);
  const autoOpened = useRef(false);
  const [editing, setEditing] = useState<ConversationDto | null>(null);
  const [archiving, setArchiving] = useState<ConversationDto | null>(null);
  const [deleting, setDeleting] = useState<ConversationDto | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Keeps a freshly created or restored conversation selected while the list
  // reloads, and avoids selecting a just-deleted/archived record from the stale
  // page before the refreshed list arrives.
  const pendingSelectionRef = useRef<
    | { readonly kind: "select"; readonly id: string }
    | { readonly kind: "removed"; readonly id: string }
    | null
  >(null);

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

  const continuitiesLoader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) {
        return Promise.reject(new Error("No world selected"));
      }
      return client.listWorldContinuities(
        selectedWorldId,
        { includeArchived: true, limit: 100 },
        { signal },
      );
    },
    [client, selectedWorldId],
  );
  const continuitiesResource = useApiResource(selectedWorldId === null ? null : continuitiesLoader);

  useEffect(() => {
    setContinuityFilter("all");
    setNewContinuityId(null);
  }, [selectedWorldId]);

  const conversationsLoader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) {
        return Promise.reject(new Error("No world selected"));
      }
      return client.listConversations(
        { worldId: selectedWorldId, includeArchived, limit: 100 },
        { signal },
      );
    },
    [client, selectedWorldId, includeArchived],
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
  const continuities = useMemo(
    () =>
      continuitiesResource.state.status === "success"
        ? orderContinuities(continuitiesResource.state.data.items)
        : [],
    [continuitiesResource.state],
  );
  const activeContinuities = continuities.filter((continuity) => continuity.status === "active");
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
  const continuityNames = useMemo(
    () => new Map(continuities.map((continuity) => [continuity.id, continuity.name])),
    [continuities],
  );

  function openNewConversation(preferredContinuityId?: string): void {
    const active = activeContinuities.find((continuity) => continuity.id === preferredContinuityId);
    const fallback =
      activeContinuities.find((continuity) => continuity.type === "main") ??
      activeContinuities[0] ??
      null;
    setNewContinuityId((active ?? fallback)?.id ?? null);
    setNewOpen(true);
  }

  function handleSwitchContinuity(continuityId: string): void {
    setContinuityFilter(continuityId);
    const name = continuityNames.get(continuityId) ?? shortenId(continuityId);
    const target = allConversations.find(
      (conversation) => conversation.continuityId === continuityId,
    );
    if (target !== undefined) {
      pendingSelectionRef.current = { kind: "select", id: target.id };
      setSelectedConversationId(target.id);
    } else {
      openNewConversation(continuityId);
    }
    toast.notify({
      tone: "info",
      title: t("Viewing continuity {name}", { name }),
      description: t(
        "The previous conversation remains unchanged and its full history is preserved.",
      ),
    });
  }

  useEffect(() => {
    if (conversationsResource.state.status !== "success") return;
    const items = conversationsResource.state.data.items;
    const pending = pendingSelectionRef.current;
    if (pending !== null) {
      if (pending.kind === "select") {
        if (!items.some((item) => item.id === pending.id)) return;
        pendingSelectionRef.current = null;
        if (selectedConversationId !== pending.id) {
          setSelectedConversationId(pending.id);
        }
        return;
      }
      if (items.some((item) => item.id === pending.id)) {
        // The list still holds the stale page that includes the removed record.
        if (selectedConversationId !== null) setSelectedConversationId(null);
        return;
      }
      pendingSelectionRef.current = null;
    }
    if (initialCharacterId !== null) {
      const matching = items.filter((item) => item.characterId === initialCharacterId);
      if (matching.length > 0) {
        if (
          selectedConversationId === null ||
          !matching.some((item) => item.id === selectedConversationId)
        ) {
          setSelectedConversationId(matching[0]?.id ?? null);
        }
      } else if (!autoOpened.current && !includeArchived) {
        autoOpened.current = true;
        setNewContinuityId(null);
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
  }, [conversationsResource.state, initialCharacterId, selectedConversationId, includeArchived]);

  async function restoreConversation(conversation: ConversationDto): Promise<void> {
    try {
      const restored = await client.restoreConversation(conversation.id);
      toast.notify({
        tone: "success",
        title: t("Conversation restored"),
        description: restored.title,
      });
      pendingSelectionRef.current = { kind: "select", id: restored.id };
      setSelectedConversationId(restored.id);
      conversationsResource.reload();
    } catch (error) {
      toast.notify({
        tone: "error",
        title: t("Restore failed"),
        description: mutationFailureView(error).message,
      });
    }
  }

  async function confirmDeleteConversation(): Promise<void> {
    if (deleting === null) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const removed = await client.deleteConversation(deleting.id);
      toast.notify({
        tone: "success",
        title: t("Conversation deleted"),
        description: removed.title,
      });
      pendingSelectionRef.current =
        selectedConversationId === removed.id ? { kind: "removed", id: removed.id } : null;
      if (selectedConversationId === removed.id) {
        setSelectedConversationId(null);
      }
      setDeleting(null);
      conversationsResource.reload();
    } catch (error) {
      setDeleteError(mutationFailureView(error).message);
    } finally {
      setDeleteBusy(false);
    }
  }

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
    if (continuityFilter !== "all" && conversation.continuityId !== continuityFilter) return false;
    if (characterFilter !== "all" && conversation.characterId !== characterFilter) return false;
    if (normalizedQuery.length === 0) return true;
    const characterName = characterNames.get(conversation.characterId) ?? "";
    const storyName =
      conversation.storyId !== null ? (storyNames.get(conversation.storyId) ?? "") : "";
    const continuityName = continuityNames.get(conversation.continuityId) ?? "";
    return (
      conversation.title.toLowerCase().includes(normalizedQuery) ||
      conversation.scene.toLowerCase().includes(normalizedQuery) ||
      characterName.toLowerCase().includes(normalizedQuery) ||
      storyName.toLowerCase().includes(normalizedQuery) ||
      continuityName.toLowerCase().includes(normalizedQuery)
    );
  });
  const groupedConversations = (() => {
    const groups: Array<{
      readonly continuity: ContinuityDto | null;
      readonly conversations: ConversationDto[];
    }> = [];
    for (const continuity of continuities) {
      const items = visibleConversations.filter(
        (conversation) => conversation.continuityId === continuity.id,
      );
      if (items.length > 0) groups.push({ continuity, conversations: items });
    }
    const knownIds = new Set(continuities.map((continuity) => continuity.id));
    const orphaned = visibleConversations.filter(
      (conversation) => !knownIds.has(conversation.continuityId),
    );
    if (orphaned.length > 0) groups.push({ continuity: null, conversations: orphaned });
    return groups;
  })();
  const baseSelectedConversation =
    allConversations.find((conversation) => conversation.id === selectedConversationId) ?? null;
  const patchedSelectedConversation =
    baseSelectedConversation !== null
      ? conversationOverrides[baseSelectedConversation.id]
      : undefined;
  const selectedConversation =
    baseSelectedConversation !== null &&
    patchedSelectedConversation !== undefined &&
    patchedSelectedConversation.version >= baseSelectedConversation.version
      ? patchedSelectedConversation
      : baseSelectedConversation;
  const selectedContinuity =
    continuities.find((continuity) => continuity.id === selectedConversation?.continuityId) ?? null;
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
  const defaultContinuityId = (() => {
    const candidates = [
      newContinuityId,
      continuityFilter !== "all" ? continuityFilter : null,
      selectedConversation?.continuityId ?? null,
    ];
    for (const candidate of candidates) {
      if (
        candidate !== null &&
        activeContinuities.some((continuity) => continuity.id === candidate)
      ) {
        return candidate;
      }
    }
    return (
      activeContinuities.find((continuity) => continuity.type === "main")?.id ??
      activeContinuities[0]?.id ??
      ""
    );
  })();

  return (
    <div className="page chat-page" data-testid="studio-conversations">
      <PageHeader
        eyebrow={t("Studio · Roleplay")}
        title={t("Conversations")}
        description={t(
          "Persistent roleplay conversations bound to a world, a character and an optional story. Write manually at any time; AI replies stream when supported and use layered non-canon memory alongside confirmed canon.",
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
              onClick={() => openNewConversation()}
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
            <div className="chat-sidebar__head">
              <div>
                <p className="eyebrow">{t("Conversation list")}</p>
                <p className="chat-sidebar__count mono">
                  {allConversations.length} / {characters.length}
                </p>
              </div>
              <span className="chat-sidebar__mark" aria-hidden="true">
                <Icon name="conversation" size={18} />
              </span>
            </div>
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
                <span className="field__label">{t("Narrative continuity")}</span>
                <select
                  className="select"
                  value={continuityFilter}
                  data-testid="continuity-filter"
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "all") setContinuityFilter("all");
                    else handleSwitchContinuity(value);
                  }}
                >
                  <option value="all">{t("All continuities")}</option>
                  {continuities.map((continuity) => (
                    <option key={continuity.id} value={continuity.id}>
                      {continuity.name} · {t(continuity.type)}
                    </option>
                  ))}
                </select>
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
              <label className="toggle-field">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(event) => setIncludeArchived(event.target.checked)}
                />
                <span>
                  <span className="toggle-field__label">{t("Show archived conversations")}</span>
                </span>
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
                  <div data-testid="conversation-groups">
                    {groupedConversations.map((group) => (
                      <section
                        key={group.continuity?.id ?? "unknown-continuity"}
                        className="chat-continuity-group"
                        data-testid="conversation-group"
                      >
                        <div className="chat-continuity-group__head">
                          <p className="eyebrow">
                            {group.continuity?.name ?? t("Other continuity")}
                          </p>
                          {group.continuity !== null ? (
                            <Badge tone={group.continuity.type === "main" ? "sage" : "bronze"}>
                              {group.continuity.type === "main"
                                ? t("Main reality")
                                : t("Branch reality ({type})", {
                                    type: t(group.continuity.type),
                                  })}
                            </Badge>
                          ) : null}
                          {group.continuity !== null && group.continuity.status === "archived" ? (
                            <Badge tone="terracotta">{t("archived")}</Badge>
                          ) : null}
                        </div>
                        <ul className="chat-conversation-list">
                          {group.conversations.map((conversation) => {
                            const conversationCharacter =
                              characters.find(
                                (character) => character.id === conversation.characterId,
                              ) ?? null;
                            const characterName =
                              characterNames.get(conversation.characterId) ??
                              t("Unknown character");
                            const storyName =
                              conversation.storyId !== null
                                ? (storyNames.get(conversation.storyId) ?? t("Unknown story"))
                                : t("No story");
                            const selected = conversation.id === selectedConversationId;
                            const isArchived =
                              conversation.status === "archived" ||
                              conversation.archivedAt !== null;
                            return (
                              <li
                                key={conversation.id}
                                className="chat-conversation"
                                data-selected={selected ? "true" : undefined}
                                data-archived={isArchived ? "true" : undefined}
                              >
                                <button
                                  type="button"
                                  className="chat-conversation__select"
                                  aria-pressed={selected}
                                  onClick={() => {
                                    pendingSelectionRef.current = null;
                                    setSelectedConversationId(conversation.id);
                                  }}
                                >
                                  {conversationCharacter !== null ? (
                                    <CharacterPortrait
                                      character={conversationCharacter}
                                      size="sm"
                                    />
                                  ) : null}
                                  <span className="chat-conversation__text">
                                    <span className="chat-conversation__title editorial">
                                      {conversation.title}
                                    </span>
                                    <span className="chat-conversation__meta">
                                      {characterName} · {storyName}
                                      {isArchived ? ` · ${t("archived")}` : ""}
                                    </span>
                                    <span className="chat-conversation__meta subtle">
                                      {t("Modified {time}", {
                                        time: formatTimestamp(conversation.modifiedAt),
                                      })}
                                    </span>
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
                                  {isArchived ? (
                                    <IconButton
                                      label={t("Restore conversation {title}", {
                                        title: conversation.title,
                                      })}
                                      icon="refresh"
                                      size="sm"
                                      tooltip={false}
                                      onClick={() => void restoreConversation(conversation)}
                                    />
                                  ) : (
                                    <IconButton
                                      label={t("Archive conversation {title}", {
                                        title: conversation.title,
                                      })}
                                      icon="archive"
                                      size="sm"
                                      tooltip={false}
                                      onClick={() => setArchiving(conversation)}
                                    />
                                  )}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                  </div>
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
                    onClick={() => openNewConversation()}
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
                world={selectedWorld}
                worldName={selectedWorld.name}
                continuity={selectedContinuity}
                continuities={continuities}
                character={selectedCharacter}
                story={selectedStory}
                characters={characters}
                stories={stories}
                chatTheme={chatTheme}
                onChatThemeChange={handleChatThemeChange}
                onSwitchContinuity={handleSwitchContinuity}
                aiResource={aiResource}
                onReloadAi={aiResource.reload}
                onEditConversation={setEditing}
                onArchiveConversation={setArchiving}
                onRestoreConversation={(conv) => void restoreConversation(conv)}
                onDeleteConversation={(conv) => {
                  setDeleteError(null);
                  setDeleting(conv);
                }}
                onConversationUpdated={(updated) => {
                  setConversationOverrides((prev) => ({ ...prev, [updated.id]: updated }));
                }}
                onWorldUpdated={(updated) => {
                  setWorldOverride(updated);
                  app.reloadWorkspace();
                }}
                onContextChanged={() => {
                  app.reloadWorkspace();
                  charactersResource.reload();
                  storiesResource.reload();
                  continuitiesResource.reload();
                  conversationsResource.reload();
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
          continuities={continuities}
          defaultCharacterId={defaultCharacterId}
          defaultContinuityId={defaultContinuityId}
          onClose={() => setNewOpen(false)}
          onCreated={(conversation) => {
            setNewOpen(false);
            setNewContinuityId(null);
            setCharacterFilter(initialCharacterId ?? "all");
            if (continuityFilter !== "all" && conversation.continuityId !== continuityFilter) {
              setContinuityFilter("all");
            }
            pendingSelectionRef.current = { kind: "select", id: conversation.id };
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
          onUpdated={(updated) => {
            setConversationOverrides((prev) => ({ ...prev, [updated.id]: updated }));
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
            if (selectedConversationId === archived.id && !includeArchived) {
              pendingSelectionRef.current = { kind: "removed", id: archived.id };
              setSelectedConversationId(null);
            }
            setArchiving(null);
            conversationsResource.reload();
          }}
        />
      ) : null}
      {deleting !== null ? (
        <Dialog
          open
          title={t("Delete conversation")}
          description={t(
            "Deleting permanently removes this conversation along with its messages, generation records, narrative memory summary and canon proposals.",
          )}
          onClose={() => {
            if (!deleteBusy) setDeleting(null);
          }}
          size="sm"
          footer={
            <div className="form__actions">
              <Button variant="ghost" disabled={deleteBusy} onClick={() => setDeleting(null)}>
                {t("Cancel")}
              </Button>
              <Button
                variant="danger"
                loading={deleteBusy}
                onClick={() => void confirmDeleteConversation()}
              >
                {t("Delete permanently")}
              </Button>
            </div>
          }
        >
          <p className="muted">
            {t("Delete {title}? This action cannot be undone.", { title: deleting.title })}
          </p>
          {deleteError !== null ? (
            <ErrorState title={t("Delete failed")} message={deleteError} />
          ) : null}
        </Dialog>
      ) : null}
    </div>
  );
}

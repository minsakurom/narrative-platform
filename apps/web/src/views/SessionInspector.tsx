import { useCallback, useState } from "react";
import type { SessionDto, SessionLifecycleActionDto } from "@narrative/contracts";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { useToast } from "../components/Toast";
import {
  classifyMutationError,
  classifyMutationSuccess,
  mutationFailureView,
} from "../data/outcomes";
import { useApiResource } from "../data/useApiResource";
import { formatTimestamp, parseJsonObjectInput, prettyJson, sessionStatusLabel } from "../format";
import { useApp } from "../state/app-context";
import { DetailRow, InlineNotice } from "./shared";
import { t } from "../i18n";

const LIFECYCLE_ACTIONS = [
  { action: "start", label: "Start", variant: "primary" },
  { action: "continue", label: "Continue", variant: "primary" },
  { action: "pause", label: "Pause", variant: "secondary" },
  { action: "resume", label: "Resume", variant: "primary" },
  { action: "finish", label: "Finish", variant: "secondary" },
  { action: "archive", label: "Archive (verb)", variant: "ghost" },
] as const satisfies readonly {
  readonly action: SessionLifecycleActionDto;
  readonly label: string;
  readonly variant: "primary" | "secondary" | "ghost";
}[];

interface OutcomeView {
  readonly tone: "success" | "warning" | "error";
  readonly title: string;
  readonly message: string;
}

/**
 * Runtime command surface for a single session. All lifecycle and interaction
 * rules stay in the backend runtime; this component only issues commands with
 * the session's optimistic version and reports the outcome honestly.
 */
export function SessionInspector({
  session,
  onSessionUpdated,
  onRefreshList,
}: {
  readonly session: SessionDto;
  readonly onSessionUpdated: (session: SessionDto) => void;
  readonly onRefreshList: () => void;
}) {
  const app = useApp();
  const toast = useToast();
  const [pendingAction, setPendingAction] = useState<SessionLifecycleActionDto | null>(null);
  const [pendingInteraction, setPendingInteraction] = useState(false);
  const [outcome, setOutcome] = useState<OutcomeView | null>(null);
  const [interactionType, setInteractionType] = useState("");
  const [interactionPayload, setInteractionPayload] = useState("{}");
  const [idempotencyKey, setIdempotencyKey] = useState("");

  const recoveryLoader = useCallback(
    (signal: AbortSignal) => app.client.recoverSession(session.id, { signal }),
    [app.client, session.id],
  );
  const recovery = useApiResource(recoveryLoader);

  const busy = pendingAction !== null || pendingInteraction;

  async function syncAfterUncertainCommit(): Promise<void> {
    try {
      const latest = await app.client.recoverSession(session.id);
      onSessionUpdated(latest.session);
    } catch {
      // Recovery view below reports its own failure; the list is still refreshed.
    }
    recovery.reload();
    onRefreshList();
  }

  async function runLifecycle(action: SessionLifecycleActionDto): Promise<void> {
    if (busy) return;
    setPendingAction(action);
    setOutcome(null);
    try {
      const response = await app.client.executeSessionLifecycle(session.id, action, {
        expectedVersion: session.version,
      });
      const publication = response.publication;
      const publicationText = t(
        "Publication report: {delivered} delivered, {failed} failed, {pending} pending. Execution {execution}… ({status}); {events} event(s).",
        {
          delivered: publication.delivered,
          failed: publication.failed,
          pending: publication.pending,
          execution: response.execution.executionId.slice(0, 8),
          status: t(response.execution.status),
          events: response.events.length,
        },
      );
      const classification = classifyMutationSuccess(response, response.publication);
      if (classification.status === "success") {
        const view: OutcomeView = {
          tone: "success",
          title: t("{action} committed", { action: t(action) }),
          message: t("Session is now {status} (v{version}). {publication}", {
            status: sessionStatusLabel(response.session.status),
            version: response.session.version,
            publication: publicationText,
          }),
        };
        setOutcome(view);
        toast.notify({
          tone: "success",
          title: t("Session {action} committed", { action: t(action) }),
          description: t("{count} event(s) recorded.", {
            count: response.events.length,
          }),
        });
      } else {
        const view: OutcomeView = {
          tone: "warning",
          title: t("Committed with publication failure"),
          message: t(
            "State and events were committed (session v{version}), but publication is incomplete. {publication}",
            { version: response.session.version, publication: publicationText },
          ),
        };
        setOutcome(view);
        toast.notify({
          tone: "warning",
          title: t("Committed with publication failure"),
          description: t(
            "Session is now {status}; publication failed {failed}, pending {pending}.",
            {
              status: sessionStatusLabel(response.session.status),
              failed: publication.failed,
              pending: publication.pending,
            },
          ),
        });
      }
      onSessionUpdated(response.session);
      recovery.reload();
      onRefreshList();
    } catch (error) {
      const classification = classifyMutationError(error);
      const view = mutationFailureView(error);
      if (classification.status === "committed-publication-failure") {
        setOutcome({
          tone: "warning",
          title: t("Committed with publication failure"),
          message: view.message,
        });
        toast.notify({
          tone: "warning",
          title: t("Committed with publication failure"),
          description: t(
            "State was persisted; publication did not complete. Recovery has been refreshed.",
          ),
        });
        await syncAfterUncertainCommit();
      } else if (classification.status === "unknown") {
        setOutcome({
          tone: "warning",
          title: t("Outcome unknown"),
          message: view.message,
        });
        toast.notify({
          tone: "warning",
          title: t("Outcome unknown"),
          description: t(
            "The command may or may not have been committed. Recovery and the list were refreshed.",
          ),
        });
        await syncAfterUncertainCommit();
      } else {
        setOutcome({
          tone: "error",
          title: t("{action} rejected by the runtime", { action: t(action) }),
          message: view.message,
        });
        toast.notify({
          tone: "error",
          title: t("Command rejected"),
          description: view.message,
        });
      }
    } finally {
      setPendingAction(null);
    }
  }

  async function runInteraction(): Promise<void> {
    if (busy) return;
    const trimmedType = interactionType.trim();
    if (trimmedType.length === 0) {
      setOutcome({
        tone: "error",
        title: t("Interaction not sent"),
        message: t("An interaction type is required before sending."),
      });
      return;
    }
    const payload = parseJsonObjectInput(interactionPayload);
    if (payload === null) {
      setOutcome({
        tone: "error",
        title: t("Interaction not sent"),
        message: t('Payload must be a valid JSON object, for example {"choice":"north"}.'),
      });
      return;
    }
    setPendingInteraction(true);
    setOutcome(null);
    try {
      const trimmedKey = idempotencyKey.trim();
      const response = await app.client.executeSessionInteraction(session.id, {
        type: trimmedType,
        payload,
        ...(trimmedKey.length > 0 ? { idempotencyKey: trimmedKey } : {}),
      });
      const publication = response.publication;
      const summary = t(
        "{result} for {type}; {events} event(s). Publication: {delivered} delivered, {failed} failed, {pending} pending. Session v{version}.",
        {
          result: response.replayed
            ? t("Interaction replayed (idempotent)")
            : t("Interaction recorded"),
          type: response.interactionType,
          events: response.events.length,
          delivered: publication.delivered,
          failed: publication.failed,
          pending: publication.pending,
          version: response.session.version,
        },
      );
      const classification = classifyMutationSuccess(response, response.publication);
      if (classification.status === "success") {
        setOutcome({ tone: "success", title: t("Interaction committed"), message: summary });
        toast.notify({
          tone: "success",
          title: t("Interaction committed"),
          description: trimmedType,
        });
      } else {
        setOutcome({
          tone: "warning",
          title: t("Committed with publication failure"),
          message: summary,
        });
        toast.notify({
          tone: "warning",
          title: t("Committed with publication failure"),
          description: t("Pending {pending}, failed {failed}.", {
            pending: publication.pending,
            failed: publication.failed,
          }),
        });
      }
      onSessionUpdated(response.session);
      recovery.reload();
      onRefreshList();
    } catch (error) {
      const classification = classifyMutationError(error);
      const view = mutationFailureView(error);
      if (classification.status === "committed-publication-failure") {
        setOutcome({
          tone: "warning",
          title: t("Committed with publication failure"),
          message: view.message,
        });
        await syncAfterUncertainCommit();
      } else if (classification.status === "unknown") {
        setOutcome({ tone: "warning", title: t("Outcome unknown"), message: view.message });
        await syncAfterUncertainCommit();
      } else {
        setOutcome({
          tone: "error",
          title: t("Interaction rejected by the runtime"),
          message: view.message,
        });
      }
    } finally {
      setPendingInteraction(false);
    }
  }

  return (
    <div className="inspector-details" data-testid="inspector-content">
      <p className="eyebrow">{t("Session")}</p>
      <h3 className="inspector-heading mono">{session.id.slice(0, 8)}…</h3>
      <div className="badge-row">
        <Badge
          tone={
            session.status === "Active"
              ? "sage"
              : session.status === "Paused"
                ? "warning"
                : session.status === "Archived"
                  ? "terracotta"
                  : session.status === "Completed"
                    ? "bronze"
                    : "neutral"
          }
        >
          {sessionStatusLabel(session.status)}
        </Badge>
        <Badge>
          {t("record v")}
          {session.version}
        </Badge>
      </div>
      <dl className="detail-list">
        <DetailRow label={t("Session ID")} mono>
          {session.id}
        </DetailRow>
        <DetailRow label={t("Story ID")} mono>
          {session.storyId}
        </DetailRow>
        <DetailRow label={t("World ID")} mono>
          {session.worldId}
        </DetailRow>
        <DetailRow label={t("Started")}>{formatTimestamp(session.startedAt)}</DetailRow>
        <DetailRow label={t("Created")}>{formatTimestamp(session.createdAt)}</DetailRow>
        <DetailRow label={t("Modified")}>{formatTimestamp(session.modifiedAt)}</DetailRow>
      </dl>

      {outcome !== null ? (
        <div
          className="inspector-outcome"
          data-tone={outcome.tone}
          role={outcome.tone === "error" ? "alert" : "status"}
          data-testid="session-outcome"
        >
          <p className="inspector-outcome__title">{outcome.title}</p>
          <p className="inspector-outcome__message">{outcome.message}</p>
        </div>
      ) : null}

      <section className="inspector-section" aria-label={t("Runtime recovery")}>
        <div className="section-heading section-heading--tight">
          <p className="eyebrow">{t("Recovery state")}</p>
          <Button
            variant="ghost"
            size="sm"
            icon="refresh"
            loading={recovery.refreshing}
            onClick={recovery.reload}
          >
            {t("Reload")}
          </Button>
        </div>
        {recovery.state.status === "loading" ? (
          <LoadingState label={t("Loading recovery…")} compact />
        ) : null}
        {recovery.state.status === "error" ? (
          <ErrorState
            title={t("Recovery unavailable")}
            message={recovery.state.error.message}
            onRetry={recovery.reload}
          />
        ) : null}
        {recovery.state.status === "success" ? (
          <div className="recovery-box" data-testid="recovery-status">
            <div className="badge-row">
              <Badge tone={recovery.state.data.consistent ? "sage" : "error"} dot>
                {recovery.state.data.consistent ? t("Consistent") : t("Inconsistent")}
              </Badge>
              <Badge tone={recovery.state.data.sequenceContiguous ? "sage" : "warning"}>
                {recovery.state.data.sequenceContiguous
                  ? t("Sequence contiguous")
                  : t("Sequence gap")}
              </Badge>
              <Badge tone="bronze">
                {t("next seq")} {recovery.state.data.nextSequence}
              </Badge>
              <Badge>{t("{count} events", { count: recovery.state.data.events.length })}</Badge>
              <Badge>v{recovery.state.data.session.version}</Badge>
            </div>
            <p className="subtle recovery-box__meta">
              {recovery.state.data.world.name} · {recovery.state.data.story.name} ·{" "}
              {t("unsequenced")} {recovery.state.data.unsequencedEventCount}
            </p>
            {recovery.state.data.notes.length > 0 ? (
              <ul className="recovery-notes">
                {recovery.state.data.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            ) : (
              <p className="subtle">{t("No recovery notes reported.")}</p>
            )}
          </div>
        ) : null}
      </section>

      <section className="inspector-section" aria-label={t("Session lifecycle commands")}>
        <p className="eyebrow">{t("Lifecycle commands")}</p>
        <p className="subtle inspector-hint">
          {t(
            "Commands use expected version {version}. The narrative runtime validates every transition; invalid commands are rejected with the runtime's message.",
            { version: session.version },
          )}
        </p>
        <div className="lifecycle-grid">
          {LIFECYCLE_ACTIONS.map((item) => (
            <Button
              key={item.action}
              variant={item.variant}
              size="sm"
              loading={pendingAction === item.action}
              disabled={busy && pendingAction !== item.action}
              onClick={() => void runLifecycle(item.action)}
            >
              {t(item.label)}
            </Button>
          ))}
        </div>
      </section>

      <section className="inspector-section" aria-label={t("Session interaction")}>
        <p className="eyebrow">{t("Interaction")}</p>
        <label className="field">
          <span className="field__label">{t("Interaction type")}</span>
          <input
            className="input"
            value={interactionType}
            onChange={(event) => setInteractionType(event.target.value)}
            placeholder={t("e.g. player.action")}
            autoComplete="off"
            maxLength={128}
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Payload (JSON object)")}</span>
          <textarea
            className="textarea mono"
            value={interactionPayload}
            onChange={(event) => setInteractionPayload(event.target.value)}
            rows={4}
            spellCheck={false}
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Idempotency key (optional)")}</span>
          <input
            className="input mono"
            value={idempotencyKey}
            onChange={(event) => setIdempotencyKey(event.target.value)}
            placeholder={t("Optional duplicate-suppression key")}
            autoComplete="off"
            maxLength={200}
          />
        </label>
        <Button
          variant="primary"
          size="sm"
          icon="arrowRight"
          loading={pendingInteraction}
          disabled={busy && !pendingInteraction}
          onClick={() => void runInteraction()}
        >
          {t("Send interaction")}
        </Button>
      </section>

      <div className="json-section">
        <p className="eyebrow">{t("Current state")}</p>
        <pre className="json-block">{prettyJson(session.currentState)}</pre>
      </div>
      <InlineNotice tone="info" title={t("No authentication or realtime channel")}>
        {t(
          "HTTP commands are attributed by the server to its default HTTP actor. Publication reports reflect the backend result; there is no WebSocket stream in this build.",
        )}
      </InlineNotice>
    </div>
  );
}

import type { NarrativeContextDto } from "@narrative/contracts";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { ErrorState } from "../components/ErrorState";
import { LoadingState } from "../components/LoadingState";
import { formatTimestamp, shortenId } from "../format";
import { t } from "../i18n";
import { inheritanceSnapshotSummary } from "./continuityUi";

export interface NarrativeContextDrawerProps {
  readonly context: NarrativeContextDto | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly characterNames: ReadonlyMap<string, string>;
  readonly storyNames: ReadonlyMap<string, string>;
  readonly onRefresh: () => void;
}

/**
 * Inspects the layered narrative context (A-L) sent to the model and shows
 * memory provenance. It never edits canon or memory; it is read-only evidence.
 */
export function NarrativeContextDrawer({
  context,
  loading,
  error,
  characterNames,
  storyNames,
  onRefresh,
}: NarrativeContextDrawerProps) {
  return (
    <section
      className="chat-context-drawer"
      aria-label={t("Narrative context & memory")}
      data-testid="chat-context-drawer"
    >
      <header className="chat-context-drawer__head">
        <div>
          <p className="eyebrow">{t("Context & memory inspection")}</p>
          <p className="subtle">
            {t(
              "Inspect the layered narrative prompt sent to the model. Confirmed canon, inherited snapshots and local or collective memory stay strictly separated.",
            )}
          </p>
        </div>
        <Button variant="ghost" size="sm" icon="refresh" loading={loading} onClick={onRefresh}>
          {t("Refresh")}
        </Button>
      </header>

      {loading && context === null ? (
        <LoadingState label={t("Building narrative context.")} compact />
      ) : null}
      {error !== null ? (
        <ErrorState
          title={t("Narrative context unavailable")}
          message={error}
          onRetry={onRefresh}
        />
      ) : null}

      {context !== null ? (
        <div className="chat-context-grid">
          <div className="chat-context-card">
            <p className="eyebrow">{t("Budget & provider")}</p>
            <dl className="detail-list">
              <div className="detail-row">
                <dt>{t("Estimated prompt tokens")}</dt>
                <dd className="mono">
                  {context.budget.estimatedTokens}
                  {context.budget.contextWindow !== null
                    ? ` / ${context.budget.contextWindow}`
                    : ` (${t("default 8192")})`}
                </dd>
              </div>
              <div className="detail-row">
                <dt>{t("Recent window")}</dt>
                <dd>
                  {t("{recent} recent · {summarized} summarized", {
                    recent: context.budget.recentMessageCount,
                    summarized: context.budget.summarizedMessageCount,
                  })}
                </dd>
              </div>
              <div className="detail-row">
                <dt>{t("Active provider")}</dt>
                <dd className="mono">
                  {context.provider.configured
                    ? `${context.provider.providerName ?? context.provider.providerType ?? "AI"} · ${context.provider.model ?? ""}`
                    : t("Not configured")}
                </dd>
              </div>
            </dl>
          </div>

          <div className="chat-context-card">
            <div className="chat-context-card__head">
              <p className="eyebrow">{t("Active continuity")}</p>
              <Badge tone={context.layers.continuity.type === "main" ? "sage" : "bronze"}>
                {t(context.layers.continuity.type)}
              </Badge>
            </div>
            <p>
              <strong>{context.layers.continuity.name}</strong>{" "}
              <span className="subtle">({t(context.layers.continuity.status)})</span>
            </p>
            <p className="subtle">
              {context.layers.continuity.parentContinuityId !== null
                ? t("Forked from {name}", {
                    name: shortenId(context.layers.continuity.parentContinuityId),
                  })
                : t("Root continuity")}{" "}
              · {t(context.layers.continuity.inheritanceMode)}
            </p>
            <p className="eyebrow">{t("Memory policy")}</p>
            <div className="badge-row">
              <Badge
                tone={
                  context.layers.localAndSharedMemory.policies.individualMemory ? "sage" : "neutral"
                }
              >
                {t("Individual {state}", {
                  state: context.layers.localAndSharedMemory.policies.individualMemory
                    ? t("on")
                    : t("off"),
                })}
              </Badge>
              <Badge
                tone={
                  context.layers.localAndSharedMemory.policies.collectiveMemory ? "sage" : "neutral"
                }
              >
                {t("Collective {state}", {
                  state: context.layers.localAndSharedMemory.policies.collectiveMemory
                    ? t("on")
                    : t("off"),
                })}
              </Badge>
              <Badge
                tone={
                  context.layers.localAndSharedMemory.policies.crossConversationRetrieval
                    ? "sage"
                    : "neutral"
                }
              >
                {t("Cross-conversation {state}", {
                  state: context.layers.localAndSharedMemory.policies.crossConversationRetrieval
                    ? t("on")
                    : t("off"),
                })}
              </Badge>
            </div>
            <div className="badge-row">
              <Badge
                tone={context.layers.continuity.canonPolicy.inheritWorldCanon ? "sage" : "neutral"}
              >
                {t("World canon {state}", {
                  state: context.layers.continuity.canonPolicy.inheritWorldCanon
                    ? t("inherited")
                    : t("isolated"),
                })}
              </Badge>
              <Badge
                tone={
                  context.layers.continuity.canonPolicy.allowContinuityCanon ? "sage" : "neutral"
                }
              >
                {t("Continuity canon {state}", {
                  state: context.layers.continuity.canonPolicy.allowContinuityCanon
                    ? t("enabled")
                    : t("disabled"),
                })}
              </Badge>
            </div>
          </div>

          <div className="chat-context-card">
            <div className="chat-context-card__head">
              <p className="eyebrow">{t("Confirmed canon")}</p>
              <Badge tone="sage">{t("Canon")}</Badge>
            </div>
            <p className="subtle">
              {t("World canon v{version}", {
                version: context.layers.world.canonVersion,
              })}
              {context.layers.confirmedCanon.characterStatus !== null
                ? ` · ${t("Status")}: ${context.layers.confirmedCanon.characterStatus}`
                : ""}
            </p>
            {context.layers.confirmedCanon.confirmedProposals.length === 0 ? (
              <p className="subtle">
                {t("No confirmed canon proposal recorded for this continuity yet.")}
              </p>
            ) : (
              <ul className="chat-context-list">
                {context.layers.confirmedCanon.confirmedProposals.map((item) => (
                  <li key={item.id} className="chat-memory-item">
                    <div className="chat-memory-item__head">
                      <Badge tone={item.scope.type === "world" ? "sage" : "bronze"}>
                        {item.scope.type === "world" ? t("World canon") : t("Continuity canon")}
                      </Badge>
                      <strong>{item.summary}</strong>
                    </div>
                    <span className="subtle mono">{formatTimestamp(item.resolvedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            {context.layers.confirmedCanon.inheritedCanon.length > 0 ? (
              <>
                <p className="eyebrow">{t("Inherited canon snapshots")}</p>
                <ul className="chat-context-list">
                  {context.layers.confirmedCanon.inheritedCanon.map((entry) => (
                    <li key={entry.inheritanceId} className="chat-memory-item">
                      <div className="chat-memory-item__head">
                        <Badge tone="success">{t("Inherited canon")}</Badge>
                        <span className="subtle">
                          {t("From {name}", { name: shortenId(entry.sourceContinuityId) })}
                        </span>
                      </div>
                      <p className="chat-memory-item__content">
                        {inheritanceSnapshotSummary("canon_event", entry.snapshot)}
                      </p>
                      <span className="mono subtle">
                        {t("Snapshot {when}", { when: formatTimestamp(entry.selectedAt) })}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <p className="subtle table-note">
              {t("Pending proposals are excluded from context until you confirm them explicitly.")}
            </p>
          </div>

          <div className="chat-context-card">
            <div className="chat-context-card__head">
              <p className="eyebrow">{t("Inherited memory")}</p>
              <Badge tone="bronze">{t("Immutable snapshot")}</Badge>
            </div>
            {context.layers.inheritedMemory.items.length === 0 ? (
              <p className="subtle">
                {t("This continuity has not inherited any memory snapshot.")}
              </p>
            ) : (
              <ul className="chat-context-list" data-testid="context-inherited-memory">
                {context.layers.inheritedMemory.items.map((entry) => (
                  <li key={entry.inheritanceId} className="chat-memory-item">
                    <div className="chat-memory-item__head">
                      <Badge tone="bronze">{t("Inherited memory")}</Badge>
                      <span className="subtle">
                        {t("From {name}", { name: shortenId(entry.sourceContinuityId) })}
                      </span>
                    </div>
                    <p className="chat-memory-item__content">
                      {inheritanceSnapshotSummary(
                        entry.sourceType === "canon_event"
                          ? "canon_event"
                          : entry.sourceType === "collective_memory"
                            ? "collective_memory"
                            : "individual_memory",
                        entry.snapshot,
                      )}
                    </p>
                    <p className="mono subtle">
                      {t("Selected {when}", { when: formatTimestamp(entry.selectedAt) })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="chat-context-card chat-context-card--wide">
            <div className="chat-context-card__head">
              <p className="eyebrow">{t("Narrative memory")}</p>
              <Badge tone="bronze">{t("Non-canon memory")}</Badge>
            </div>
            <p className="subtle">
              {t(
                "Individual memories stay scoped to this continuity and character; collective memories appear only when explicitly shared.",
              )}
            </p>

            {context.layers.localAndSharedMemory.currentSummary === null ? (
              <p className="subtle">{t("No summary recorded for this conversation yet.")}</p>
            ) : (
              <>
                <p className="eyebrow">{t("Current conversation summary")}</p>
                <div className="chat-memory-item" data-testid="context-current-summary">
                  <div className="chat-memory-item__head">
                    <Badge tone="bronze">{t("Current summary")}</Badge>
                    <strong>
                      {context.layers.localAndSharedMemory.currentSummary.conversationTitle}
                    </strong>
                    <span className="mono subtle">
                      {t("seq {from}-{to}", {
                        from: context.layers.localAndSharedMemory.currentSummary
                          .coveredFromSequence,
                        to: context.layers.localAndSharedMemory.currentSummary.coveredToSequence,
                      })}
                    </span>
                  </div>
                  <p className="chat-memory-item__content">
                    {context.layers.localAndSharedMemory.currentSummary.content}
                  </p>
                </div>
              </>
            )}

            <p className="eyebrow">{t("Own memory retrieval")}</p>
            {context.layers.localAndSharedMemory.retrieved.length === 0 ? (
              <p className="subtle">
                {context.layers.localAndSharedMemory.policies.individualMemory
                  ? t("No memory from another conversation in this continuity matched this scene.")
                  : t("Individual memory retrieval is disabled for this continuity.")}
              </p>
            ) : (
              <ul className="chat-context-list">
                {context.layers.localAndSharedMemory.retrieved.map((memory) => (
                  <li key={memory.id} className="chat-memory-item">
                    <div className="chat-memory-item__head">
                      <Badge tone={memory.source === "inherited" ? "success" : "neutral"}>
                        {memory.source === "inherited" ? t("Inherited") : t("Related conversation")}
                      </Badge>
                      <strong>{memory.conversationTitle}</strong>
                      <span className="mono subtle">
                        {t("seq {from}-{to}", {
                          from: memory.coveredFromSequence,
                          to: memory.coveredToSequence,
                        })}
                      </span>
                    </div>
                    <p className="chat-memory-item__content">{memory.content}</p>
                    <p className="mono subtle">
                      {t("Experienced by {character} · remembered by {remembered}", {
                        character:
                          characterNames.get(memory.experiencedByCharacterId) ??
                          shortenId(memory.experiencedByCharacterId),
                        remembered:
                          characterNames.get(memory.rememberedByCharacterId) ??
                          shortenId(memory.rememberedByCharacterId),
                      })}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <p className="eyebrow">{t("Shared collective memories")}</p>
            {context.layers.localAndSharedMemory.collective.length === 0 ? (
              <p className="subtle">
                {context.layers.localAndSharedMemory.policies.collectiveMemory
                  ? t("No shared collective memories are available to this character.")
                  : t("Collective memory is disabled for this continuity.")}
              </p>
            ) : (
              <ul className="chat-context-list" data-testid="context-collective-memory">
                {context.layers.localAndSharedMemory.collective.map((memory) => (
                  <li key={memory.id} className="chat-memory-item">
                    <div className="chat-memory-item__head">
                      <Badge tone="bronze">{t("Collective memory")}</Badge>
                      <strong>{memory.conversationTitle}</strong>
                      <span className="mono subtle">
                        {t("seq {from}-{to}", {
                          from: memory.coveredFromSequence,
                          to: memory.coveredToSequence,
                        })}
                      </span>
                    </div>
                    <p className="chat-memory-item__content">{memory.content}</p>
                    <p className="mono subtle">
                      {t("Experienced by {character} · remembered by {remembered}", {
                        character:
                          characterNames.get(memory.experiencedByCharacterId) ??
                          shortenId(memory.experiencedByCharacterId),
                        remembered:
                          characterNames.get(memory.rememberedByCharacterId) ??
                          shortenId(memory.rememberedByCharacterId),
                      })}
                    </p>
                    {memory.sharingJustification !== null &&
                    memory.sharingJustification.length > 0 ? (
                      <p className="subtle">
                        {t("Sharing justification: {justification}", {
                          justification: memory.sharingJustification,
                        })}
                      </p>
                    ) : null}
                    {memory.sharedAt !== null ? (
                      <p className="mono subtle">
                        {t("Shared {when}", { when: formatTimestamp(memory.sharedAt) })}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="chat-context-card" data-testid="context-lorebook">
            <div className="chat-context-card__head">
              <p className="eyebrow">{t("World Info / Lorebook")}</p>
              <Badge tone={context.layers.lorebook.length > 0 ? "sage" : "neutral"}>
                {t("{count} active", { count: context.layers.lorebook.length })}
              </Badge>
            </div>
            {context.layers.lorebook.length === 0 ? (
              <p className="subtle">{t("No lorebook entry matched this scene.")}</p>
            ) : (
              <ul className="chat-context-list">
                {context.layers.lorebook.map((entry) => (
                  <li key={entry.id} className="chat-memory-item">
                    <div className="chat-memory-item__head">
                      <Badge tone={entry.constant ? "bronze" : "neutral"}>
                        {entry.constant ? t("Always include") : t("Keyword match")}
                      </Badge>
                      <span className="mono subtle">
                        {entry.keys.length > 0 ? entry.keys.join(", ") : t("No keywords")}
                      </span>
                    </div>
                    <p className="chat-memory-item__content">{entry.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="chat-context-card" data-testid="context-roleplay">
            <div className="chat-context-card__head">
              <p className="eyebrow">{t("Prompt preset & persona")}</p>
              <Badge tone="neutral">{t("Layer L")}</Badge>
            </div>
            <dl className="detail-list">
              <div className="detail-row">
                <dt>{t("Persona")}</dt>
                <dd>
                  {context.layers.roleplay.persona.name || t("Not set")}
                  {context.layers.roleplay.persona.description.length > 0
                    ? ` A� ${context.layers.roleplay.persona.description}`
                    : ""}
                </dd>
              </div>
              <div className="detail-row">
                <dt>{t("Prompt preset")}</dt>
                <dd>{context.layers.roleplay.preset.name || t("Not set")}</dd>
              </div>
              {context.layers.roleplay.preset.systemPrompt.length > 0 ? (
                <div className="detail-row">
                  <dt>{t("System prompt")}</dt>
                  <dd>{context.layers.roleplay.preset.systemPrompt}</dd>
                </div>
              ) : null}
              {context.layers.roleplay.preset.authorNote.length > 0 ? (
                <div className="detail-row">
                  <dt>{t("Author's note")}</dt>
                  <dd>{context.layers.roleplay.preset.authorNote}</dd>
                </div>
              ) : null}
            </dl>
          </div>

          {context.layers.relevantRelationships.length > 0 ? (
            <div className="chat-context-card chat-context-card--wide">
              <p className="eyebrow">{t("Relevant relationships")}</p>
              <ul className="chat-context-list">
                {context.layers.relevantRelationships.map((rel) => {
                  const source =
                    characterNames.get(rel.sourceEntityId) ??
                    storyNames.get(rel.sourceEntityId) ??
                    shortenId(rel.sourceEntityId);
                  const target =
                    characterNames.get(rel.targetEntityId) ??
                    storyNames.get(rel.targetEntityId) ??
                    shortenId(rel.targetEntityId);
                  return (
                    <li key={rel.id}>
                      <Badge tone="neutral">{t(rel.relationshipType)}</Badge> {source}{" "}
                      {rel.directed ? "→" : "↔"} {target}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {context.layers.recentHistory.length > 0 ? (
            <div className="chat-context-card chat-context-card--wide">
              <p className="eyebrow">{t("Recent history")}</p>
              <p className="subtle">
                {t("{count} recent message(s) included without duplicating summary coverage.", {
                  count: context.layers.recentHistory.length,
                })}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

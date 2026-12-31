import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  ContinuityDto,
  InheritanceSelection,
  InheritableItemDto,
  MemoryPolicyPatch,
  NarrativeMemoryRecordDto,
} from "@narrative/contracts";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { FormDialog, type FormSubmitResult } from "../components/FormDialog";
import { LoadingState } from "../components/LoadingState";
import { useToast } from "../components/Toast";
import { mutationFailureView } from "../data/outcomes";
import { useApiResource } from "../data/useApiResource";
import { formatTimestamp, shortenId } from "../format";
import { useApp } from "../state/app-context";
import { t } from "../i18n";
import { InlineNotice, NoWorldState, PageHeader } from "./shared";
import {
  diffMemoryPolicy,
  inheritanceSnapshotSummary,
  inheritableItemKey,
  mainContinuity,
  orderContinuities,
  selectionFromItem,
} from "./continuityUi";

function continuityTypeTone(type: ContinuityDto["type"]) {
  return type === "main" ? "sage" : type === "alternate" ? "bronze" : "neutral";
}

function statusTone(status: ContinuityDto["status"]) {
  return status === "active" ? "sage" : "terracotta";
}

export function ContinuitiesSection() {
  const app = useApp();
  const toast = useToast();
  const { client, selectedWorld, selectedWorldId } = app;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [forkSource, setForkSource] = useState<ContinuityDto | null>(null);
  const [inheritTarget, setInheritTarget] = useState<ContinuityDto | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [sharingBusyId, setSharingBusyId] = useState<string | null>(null);

  const continuitiesLoader = useCallback(
    (signal: AbortSignal) => {
      if (selectedWorldId === null) return Promise.reject(new Error("No world selected"));
      return client.listWorldContinuities(
        selectedWorldId,
        { includeArchived: true, limit: 100 },
        { signal },
      );
    },
    [client, selectedWorldId],
  );
  const continuities = useApiResource(selectedWorldId === null ? null : continuitiesLoader);

  useEffect(() => {
    setSelectedId(null);
  }, [selectedWorldId]);

  const continuityItems = useMemo(
    () =>
      continuities.state.status === "success"
        ? orderContinuities(continuities.state.data.items)
        : [],
    [continuities.state],
  );

  useEffect(() => {
    if (continuities.state.status !== "success") return;
    if (continuityItems.length === 0) {
      setSelectedId(null);
      return;
    }
    if (selectedId === null) {
      const preferred = mainContinuity(continuityItems) ?? continuityItems[0];
      if (preferred !== undefined) setSelectedId(preferred.id);
    }
  }, [continuities.state, continuityItems, selectedId]);

  const selected =
    continuityItems.find((item) => item.id === selectedId) ??
    mainContinuity(continuityItems) ??
    continuityItems[0] ??
    null;
  const activeSelectedId = selected?.id ?? null;

  const lineageLoader = useCallback(
    (signal: AbortSignal) => {
      if (activeSelectedId === null) return Promise.reject(new Error("No continuity selected"));
      return client.getContinuityLineage(activeSelectedId, { signal });
    },
    [client, activeSelectedId],
  );
  const lineage = useApiResource(activeSelectedId === null ? null : lineageLoader);

  const memoriesLoader = useCallback(
    (signal: AbortSignal) => {
      if (activeSelectedId === null) return Promise.reject(new Error("No continuity selected"));
      return client.listContinuityMemories(activeSelectedId, { limit: 100 }, { signal });
    },
    [client, activeSelectedId],
  );
  const memories = useApiResource(activeSelectedId === null ? null : memoriesLoader);

  const inheritedLoader = useCallback(
    (signal: AbortSignal) => {
      if (activeSelectedId === null) return Promise.reject(new Error("No continuity selected"));
      return client.listInheritedMemories(activeSelectedId, { signal });
    },
    [client, activeSelectedId],
  );
  const inherited = useApiResource(activeSelectedId === null ? null : inheritedLoader);

  const continuityNames = useMemo(
    () => new Map(continuityItems.map((item) => [item.id, item.name])),
    [continuityItems],
  );

  function reloadSelected(): void {
    continuities.reload();
    lineage.reload();
    memories.reload();
    inherited.reload();
  }

  async function handleSaveMemoryPolicy(
    continuity: ContinuityDto,
    patch: MemoryPolicyPatch,
  ): Promise<void> {
    try {
      const updated = await client.patchContinuityMemoryPolicy(continuity.id, {
        ...patch,
        expectedVersion: continuity.version,
      });
      toast.notify({
        tone: "success",
        title: t("Memory policy updated"),
        description: updated.name,
      });
      reloadSelected();
    } catch (error) {
      toast.notify({
        tone: "error",
        title: t("Operation failed"),
        description: mutationFailureView(error).message,
      });
    }
  }

  async function handleSaveCanonPolicy(
    continuity: ContinuityDto,
    next: { readonly inheritWorldCanon: boolean; readonly allowContinuityCanon: boolean },
  ): Promise<void> {
    try {
      const updated = await client.updateContinuity(continuity.id, {
        canonPolicy: next,
        expectedVersion: continuity.version,
      });
      toast.notify({
        tone: "success",
        title: t("Canon policy updated"),
        description: updated.name,
      });
      reloadSelected();
    } catch (error) {
      toast.notify({
        tone: "error",
        title: t("Operation failed"),
        description: mutationFailureView(error).message,
      });
    }
  }

  async function handleToggleStatus(continuity: ContinuityDto): Promise<void> {
    if (statusBusy) return;
    setStatusBusy(true);
    try {
      const nextStatus = continuity.status === "active" ? "archived" : "active";
      const updated = await client.updateContinuity(continuity.id, {
        status: nextStatus,
        expectedVersion: continuity.version,
      });
      toast.notify({
        tone: "success",
        title: nextStatus === "archived" ? t("Continuity archived") : t("Continuity reactivated"),
        description: updated.name,
      });
      reloadSelected();
    } catch (error) {
      toast.notify({
        tone: "error",
        title: t("Operation failed"),
        description: mutationFailureView(error).message,
      });
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleToggleSharing(memory: NarrativeMemoryRecordDto): Promise<void> {
    if (sharingBusyId !== null) return;
    setSharingBusyId(memory.id);
    try {
      const updated = await client.updateMemorySharing(memory.id, {
        shared: !memory.shared,
      });
      toast.notify({
        tone: "success",
        title: updated.shared ? t("Memory shared") : t("Memory made individual"),
        description: updated.conversationTitle,
      });
      memories.reload();
    } catch (error) {
      toast.notify({
        tone: "error",
        title: t("Operation failed"),
        description: mutationFailureView(error).message,
      });
    } finally {
      setSharingBusyId(null);
    }
  }

  if (selectedWorldId === null || selectedWorld === null) {
    return (
      <div className="page" data-testid="studio-continuities">
        <PageHeader
          eyebrow={t("Studio · Narrative continuities")}
          title={t("Continuities")}
          description={t(
            "Narrative continuities isolate memory, canon and conversations inside each world. Every world keeps exactly one main continuity and any explicit branches forked from it.",
          )}
        />
        <NoWorldState
          hint={t(
            "Choose a world in the workspace selector to inspect its continuities and narrative memory.",
          )}
        />
      </div>
    );
  }

  const memoriesItems = memories.state.status === "success" ? memories.state.data.items : [];
  const inheritedItems = inherited.state.status === "success" ? inherited.state.data.items : [];
  const ancestors = lineage.state.status === "success" ? lineage.state.data.ancestors : [];
  const descendants = lineage.state.status === "success" ? lineage.state.data.descendants : [];
  const otherContinuities = continuityItems.filter(
    (item) => item.id !== selected?.id && item.status === "active",
  );

  return (
    <div className="page" data-testid="studio-continuities">
      <PageHeader
        eyebrow={t("Studio · Narrative continuities")}
        title={t("Continuities")}
        description={t(
          "Narrative continuities isolate memory, canon and conversations inside each world. Forks never inherit automatically: select each memory or confirmed canon event explicitly and keep an immutable snapshot.",
        )}
        actions={
          <Button
            variant="primary"
            icon="plus"
            disabled={selectedWorld.archivedAt !== null}
            onClick={() => setCreateOpen(true)}
          >
            {t("New continuity")}
          </Button>
        }
      />

      {continuities.state.status === "loading" ? (
        <LoadingState label={t("Loading continuities.")} />
      ) : null}
      {continuities.state.status === "error" ? (
        <ErrorState
          title={t("Continuities unavailable")}
          message={continuities.state.error.message}
          onRetry={continuities.reload}
        />
      ) : null}

      {continuities.state.status === "success" ? (
        <div className="chat-context-grid">
          <div className="chat-context-card">
            <div className="chat-context-card__head">
              <p className="eyebrow">{t("World continuities")}</p>
              <Badge>{continuityItems.length}</Badge>
            </div>
            {continuityItems.length === 0 ? (
              <p className="subtle">{t("No continuity is available for this world.")}</p>
            ) : (
              <ul className="chat-context-list">
                {continuityItems.map((continuity) => {
                  const isSelected = continuity.id === selected?.id;
                  return (
                    <li key={continuity.id}>
                      <button
                        type="button"
                        className={
                          isSelected
                            ? "chat-conversation__select chat-continuity-option--selected"
                            : "chat-conversation__select"
                        }
                        aria-pressed={isSelected}
                        data-testid="continuity-option"
                        onClick={() => setSelectedId(continuity.id)}
                      >
                        <span className="chat-conversation__title editorial">
                          {continuity.name}
                        </span>
                        <span className="badge-row">
                          <Badge tone={continuityTypeTone(continuity.type)}>
                            {t(continuity.type)}
                          </Badge>
                          <Badge tone={statusTone(continuity.status)}>{t(continuity.status)}</Badge>
                        </span>
                        <span className="chat-conversation__meta subtle">
                          {continuity.parentContinuityId !== null
                            ? t("Forked from {name}", {
                                name:
                                  continuityNames.get(continuity.parentContinuityId) ??
                                  shortenId(continuity.parentContinuityId),
                              })
                            : t("Root continuity")}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="subtle table-note">
              {t(
                "Archiving a continuity hides it from new chats without deleting its messages, memories or canon records.",
              )}
            </p>
          </div>

          {selected !== null ? (
            <div className="chat-context-card chat-context-card--wide">
              <div className="chat-context-card__head">
                <div>
                  <p className="eyebrow">{t("Active continuity")}</p>
                  <h3 className="editorial">{selected.name}</h3>
                </div>
                <div className="badge-row">
                  <Badge tone={continuityTypeTone(selected.type)}>{t(selected.type)}</Badge>
                  <Badge tone={statusTone(selected.status)}>{t(selected.status)}</Badge>
                </div>
              </div>
              <p className="muted">
                {selected.description.length > 0
                  ? selected.description
                  : t("No description recorded.")}
              </p>
              <dl className="detail-list">
                <div className="detail-row">
                  <dt>{t("Narrative reality")}</dt>
                  <dd data-testid="continuity-reality">
                    {selected.type === "main"
                      ? t("Main reality")
                      : t("Branch reality ({type})", { type: t(selected.type) })}
                  </dd>
                </div>
                <div className="detail-row">
                  <dt>{t("Parent continuity")}</dt>
                  <dd>
                    {selected.parentContinuityId !== null
                      ? (continuityNames.get(selected.parentContinuityId) ??
                        shortenId(selected.parentContinuityId))
                      : t("None")}
                  </dd>
                </div>
                <div className="detail-row">
                  <dt>{t("Inheritance mode")}</dt>
                  <dd className="mono">{t(selected.inheritanceMode)}</dd>
                </div>
                <div className="detail-row">
                  <dt>{t("Version")}</dt>
                  <dd className="mono">v{selected.version}</dd>
                </div>
              </dl>
              <div className="actions-row">
                <Button
                  variant="secondary"
                  size="sm"
                  icon="relationship"
                  disabled={selected.status !== "active"}
                  onClick={() => setForkSource(selected)}
                >
                  {t("Fork continuity")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon="layers"
                  disabled={selected.status !== "active" || otherContinuities.length === 0}
                  onClick={() => setInheritTarget(selected)}
                >
                  {t("Inherit memories")}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={selected.status === "active" ? "archive" : "refresh"}
                  loading={statusBusy}
                  onClick={() => void handleToggleStatus(selected)}
                >
                  {selected.status === "active" ? t("Archive (verb)") : t("Reactivate")}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {selected !== null ? (
        <>
          <div className="section-heading">
            <div>
              <h2>{t("Genealogy & policies")}</h2>
              <p className="section-subtitle">
                {t("Review the lineage of {name} and decide how its memory and canon behave.", {
                  name: selected.name,
                })}
              </p>
            </div>
          </div>
          <div className="chat-context-grid">
            <div className="chat-context-card">
              <p className="eyebrow">{t("Lineage")}</p>
              {lineage.state.status === "loading" ? (
                <LoadingState label={t("Loading genealogy.")} compact />
              ) : null}
              {lineage.state.status === "error" ? (
                <ErrorState
                  title={t("Lineage unavailable")}
                  message={lineage.state.error.message}
                  onRetry={lineage.reload}
                />
              ) : null}
              {lineage.state.status === "success" ? (
                <>
                  <p className="subtle">{t("Ancestors")}</p>
                  {ancestors.length === 0 ? (
                    <p className="subtle">{t("This continuity has no parent branch.")}</p>
                  ) : (
                    <ol className="chat-context-list">
                      {ancestors.map((ancestor) => (
                        <li key={ancestor.id}>
                          <strong>{ancestor.name}</strong>{" "}
                          <Badge tone={continuityTypeTone(ancestor.type)}>{t(ancestor.type)}</Badge>
                        </li>
                      ))}
                      <li>
                        <strong>{selected.name}</strong>{" "}
                        <Badge tone={continuityTypeTone(selected.type)}>{t(selected.type)}</Badge>
                      </li>
                    </ol>
                  )}
                  <p className="subtle">{t("Descendant branches")}</p>
                  {descendants.length === 0 ? (
                    <p className="subtle">{t("No branches fork from this continuity yet.")}</p>
                  ) : (
                    <ul className="chat-context-list">
                      {descendants.map((descendant) => (
                        <li key={descendant.id}>
                          <strong>{descendant.name}</strong>{" "}
                          <Badge tone={continuityTypeTone(descendant.type)}>
                            {t(descendant.type)}
                          </Badge>{" "}
                          <Badge tone={statusTone(descendant.status)}>{t(descendant.status)}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : null}
            </div>

            <MemoryPolicyEditor
              key={`memory:${selected.id}:${selected.version}`}
              continuity={selected}
              onSave={(patch) => handleSaveMemoryPolicy(selected, patch)}
            />
            <CanonPolicyEditor
              key={`canon:${selected.id}:${selected.version}`}
              continuity={selected}
              onSave={(policy) => handleSaveCanonPolicy(selected, policy)}
            />
          </div>

          <div className="section-heading">
            <div>
              <h2>{t("Continuity memories")}</h2>
              <p className="section-subtitle">
                {t(
                  "Individual memories stay scoped to a character; collective memories require explicit sharing before they can be retrieved or inherited.",
                )}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              icon="refresh"
              loading={memories.refreshing}
              onClick={memories.reload}
            >
              {t("Refresh")}
            </Button>
          </div>
          {memories.state.status === "loading" ? (
            <LoadingState label={t("Loading continuity memories.")} compact />
          ) : null}
          {memories.state.status === "error" ? (
            <ErrorState
              title={t("Memories unavailable")}
              message={memories.state.error.message}
              onRetry={memories.reload}
            />
          ) : null}
          {memories.state.status === "success" && memoriesItems.length === 0 ? (
            <EmptyState
              title={t("No memories in this continuity")}
              description={t(
                "Narrative memories are created from conversation summaries or shared explicitly from this panel once a summary exists.",
              )}
              icon="layers"
              compact
            />
          ) : null}
          {memoriesItems.length > 0 ? (
            <ul className="chat-context-list" data-testid="continuity-memories">
              {memoriesItems.map((memory) => (
                <li key={memory.id} className="chat-memory-item">
                  <div className="chat-memory-item__head">
                    <Badge tone={memory.scope === "collective" ? "bronze" : "neutral"}>
                      {memory.scope === "collective"
                        ? t("Collective memory")
                        : t("Individual memory")}
                    </Badge>
                    <Badge tone={memory.shared ? "sage" : "neutral"}>
                      {memory.shared ? t("Shared") : t("Not shared")}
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
                      character: shortenId(memory.experiencedByCharacterId),
                      remembered: shortenId(memory.rememberedByCharacterId),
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
                  <div className="actions-row">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="relationship"
                      loading={sharingBusyId === memory.id}
                      disabled={selected.status !== "active"}
                      onClick={() => void handleToggleSharing(memory)}
                    >
                      {memory.shared ? t("Make individual only") : t("Share collectively")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="section-heading">
            <div>
              <h2>{t("Inherited memories & canon")}</h2>
              <p className="section-subtitle">
                {t(
                  "Inherited items are immutable snapshots with their source continuity, conversation and author metadata preserved.",
                )}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              icon="refresh"
              loading={inherited.refreshing}
              onClick={inherited.reload}
            >
              {t("Refresh")}
            </Button>
          </div>
          {inherited.state.status === "error" ? (
            <ErrorState
              title={t("Inherited items unavailable")}
              message={inherited.state.error.message}
              onRetry={inherited.reload}
            />
          ) : null}
          {inherited.state.status === "success" && inheritedItems.length === 0 ? (
            <p className="subtle" data-testid="inherited-empty">
              {t(
                "This continuity has not inherited memories or canon events. Fork it or use Inherit memories to take an explicit snapshot.",
              )}
            </p>
          ) : null}
          {inheritedItems.length > 0 ? (
            <ul className="chat-context-list" data-testid="inherited-memories">
              {inheritedItems.map((inheritance) => (
                <li key={inheritance.id} className="chat-memory-item">
                  <div className="chat-memory-item__head">
                    <Badge tone={inheritance.sourceType === "canon_event" ? "sage" : "bronze"}>
                      {inheritance.sourceType === "canon_event"
                        ? t("Inherited canon event")
                        : inheritance.sourceType === "collective_memory"
                          ? t("Inherited collective memory")
                          : t("Inherited individual memory")}
                    </Badge>
                    <span className="subtle">
                      {t("From {name}", {
                        name:
                          continuityNames.get(inheritance.sourceContinuityId) ??
                          shortenId(inheritance.sourceContinuityId),
                      })}
                    </span>
                  </div>
                  <p className="chat-memory-item__content">
                    {inheritanceSnapshotSummary(
                      inheritance.sourceType,
                      inheritance.inheritedSnapshot,
                    )}
                  </p>
                  <p className="mono subtle">
                    {t("Snapshot by {who} · {when}", {
                      who: inheritance.selectedBy,
                      when: formatTimestamp(inheritance.selectedAt),
                    })}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}

      {createOpen && selectedWorldId !== null ? (
        <CreateContinuityDialog
          worldId={selectedWorldId}
          onClose={() => setCreateOpen(false)}
          onCreated={(created) => {
            setCreateOpen(false);
            setSelectedId(created.id);
            continuities.reload();
          }}
        />
      ) : null}
      {forkSource !== null ? (
        <ForkContinuityDialog
          source={forkSource}
          onClose={() => setForkSource(null)}
          onCreated={(created) => {
            setForkSource(null);
            setSelectedId(created.id);
            toast.notify({
              tone: "success",
              title: t("Continuity forked"),
              description: created.name,
            });
            reloadSelected();
          }}
        />
      ) : null}
      {inheritTarget !== null ? (
        <InheritContinuityDialog
          target={inheritTarget}
          sources={otherContinuities}
          onClose={() => setInheritTarget(null)}
          onDone={(count) => {
            setInheritTarget(null);
            toast.notify({
              tone: "success",
              title: t("Inheritance applied"),
              description: t("{count} snapshot(s) recorded.", { count }),
            });
            reloadSelected();
          }}
        />
      ) : null}
    </div>
  );
}

function MemoryPolicyEditor({
  continuity,
  onSave,
}: {
  readonly continuity: ContinuityDto;
  readonly onSave: (patch: MemoryPolicyPatch) => Promise<void>;
}) {
  const [individual, setIndividual] = useState(continuity.memoryPolicy.individualMemory);
  const [collective, setCollective] = useState(continuity.memoryPolicy.collectiveMemory);
  const [crossConversation, setCrossConversation] = useState(
    continuity.memoryPolicy.crossConversationRetrieval,
  );
  const [saving, setSaving] = useState(false);
  const patch = diffMemoryPolicy(continuity.memoryPolicy, {
    individualMemory: individual,
    collectiveMemory: collective,
    crossConversationRetrieval: crossConversation,
  });

  async function save(): Promise<void> {
    if (patch === null || saving) return;
    setSaving(true);
    try {
      await onSave(patch);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="chat-context-card">
      <div className="chat-context-card__head">
        <p className="eyebrow">{t("Memory policy")}</p>
        <Badge tone="bronze">{t("Non-destructive")}</Badge>
      </div>
      <label className="toggle-field">
        <input
          type="checkbox"
          checked={individual}
          onChange={(event) => setIndividual(event.target.checked)}
        />
        <span>
          <span className="toggle-field__label">{t("Individual memory")}</span>
          <span className="toggle-field__hint">
            {t("Each character only recalls its own conversation summaries.")}
          </span>
        </span>
      </label>
      <label className="toggle-field">
        <input
          type="checkbox"
          checked={collective}
          onChange={(event) => setCollective(event.target.checked)}
        />
        <span>
          <span className="toggle-field__label">{t("Collective memory")}</span>
          <span className="toggle-field__hint">
            {t("Enables retrieval of memories explicitly marked as shared.")}
          </span>
        </span>
      </label>
      <label className="toggle-field">
        <input
          type="checkbox"
          checked={crossConversation}
          onChange={(event) => setCrossConversation(event.target.checked)}
        />
        <span>
          <span className="toggle-field__label">{t("Cross-conversation retrieval")}</span>
          <span className="toggle-field__hint">
            {t("Lets other conversations in this continuity recall stored memories.")}
          </span>
        </span>
      </label>
      <p className="subtle table-note">
        {t(
          "Disabling a modality blocks new retrievals without destroying stored memories; enabling collective memory never publishes individual memories automatically.",
        )}
      </p>
      <div className="actions-row">
        <Button
          variant="secondary"
          size="sm"
          icon="check"
          loading={saving}
          disabled={patch === null || continuity.status !== "active"}
          onClick={() => void save()}
        >
          {t("Save memory policy")}
        </Button>
      </div>
    </div>
  );
}

function CanonPolicyEditor({
  continuity,
  onSave,
}: {
  readonly continuity: ContinuityDto;
  readonly onSave: (policy: {
    readonly inheritWorldCanon: boolean;
    readonly allowContinuityCanon: boolean;
  }) => Promise<void>;
}) {
  const [inheritWorldCanon, setInheritWorldCanon] = useState(
    continuity.canonPolicy.inheritWorldCanon,
  );
  const [allowContinuityCanon, setAllowContinuityCanon] = useState(
    continuity.canonPolicy.allowContinuityCanon,
  );
  const [saving, setSaving] = useState(false);
  const dirty =
    inheritWorldCanon !== continuity.canonPolicy.inheritWorldCanon ||
    allowContinuityCanon !== continuity.canonPolicy.allowContinuityCanon;

  async function save(): Promise<void> {
    if (!dirty || saving) return;
    setSaving(true);
    try {
      await onSave({ inheritWorldCanon, allowContinuityCanon });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="chat-context-card">
      <div className="chat-context-card__head">
        <p className="eyebrow">{t("Canon policy")}</p>
        <Badge tone="sage">{t("Multilevel canon")}</Badge>
      </div>
      <label className="toggle-field">
        <input
          type="checkbox"
          checked={inheritWorldCanon}
          onChange={(event) => setInheritWorldCanon(event.target.checked)}
        />
        <span>
          <span className="toggle-field__label">{t("Inherit world canon")}</span>
          <span className="toggle-field__hint">
            {t("World-scoped confirmed canon applies to this continuity.")}
          </span>
        </span>
      </label>
      <label className="toggle-field">
        <input
          type="checkbox"
          checked={allowContinuityCanon}
          onChange={(event) => setAllowContinuityCanon(event.target.checked)}
        />
        <span>
          <span className="toggle-field__label">{t("Allow continuity canon")}</span>
          <span className="toggle-field__hint">
            {t("Confirmed proposals scoped to this continuity stay local to it.")}
          </span>
        </span>
      </label>
      <p className="subtle table-note">
        {t(
          "Canon and memory stay separate: only explicitly confirmed proposals become canon, and confirming canon in a branch never changes the main continuity automatically.",
        )}
      </p>
      <div className="actions-row">
        <Button
          variant="secondary"
          size="sm"
          icon="check"
          loading={saving}
          disabled={!dirty || continuity.status !== "active"}
          onClick={() => void save()}
        >
          {t("Save canon policy")}
        </Button>
      </div>
    </div>
  );
}

function CreateContinuityDialog({
  worldId,
  onClose,
  onCreated,
}: {
  readonly worldId: string;
  readonly onClose: () => void;
  readonly onCreated: (continuity: ContinuityDto) => void;
}) {
  const app = useApp();
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"alternate" | "experimental">("alternate");

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      return { ok: false, message: t("A continuity name is required.") };
    }
    try {
      const created = await app.client.createContinuity(worldId, {
        name: trimmed,
        description: description.trim(),
        type,
      });
      toast.notify({
        tone: "success",
        title: t("Continuity created"),
        description: created.name,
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
      title={t("New continuity")}
      description={t(
        "A new branch starts isolated: it does not read from or dynamically inherit from another continuity.",
      )}
      submitLabel={t("Create continuity")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={120}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Type")}</span>
        <select
          className="select"
          name="type"
          value={type}
          onChange={(event) => setType(event.target.value as "alternate" | "experimental")}
        >
          <option value="alternate">{t("alternate")}</option>
          <option value="experimental">{t("experimental")}</option>
        </select>
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
    </FormDialog>
  );
}

function ForkContinuityDialog({
  source,
  onClose,
  onCreated,
}: {
  readonly source: ContinuityDto;
  readonly onClose: () => void;
  readonly onCreated: (continuity: ContinuityDto) => void;
}) {
  const app = useApp();
  const [name, setName] = useState(`${source.name} branch`);
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"alternate" | "experimental">("alternate");
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(new Set());

  const itemsLoader = useCallback(
    (signal: AbortSignal) => app.client.listInheritableItems(source.id, { signal }),
    [app.client, source.id],
  );
  const items = useApiResource(itemsLoader);
  const availableItems = items.state.status === "success" ? items.state.data.items : [];

  function toggle(key: string): void {
    setSelectedKeys((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      return { ok: false, message: t("A continuity name is required.") };
    }
    const selections: InheritanceSelection[] = availableItems
      .filter((item) => selectedKeys.has(inheritableItemKey(item)))
      .map(selectionFromItem);
    try {
      const result = await app.client.forkContinuity(source.id, {
        name: trimmed,
        description: description.trim(),
        type,
        selectedItems: selections,
      });
      onCreated(result.continuity);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Fork continuity")}
      description={t(
        "Creates an isolated branch from {name}. Only the items you select are copied as immutable snapshots with their provenance.",
        { name: source.name },
      )}
      submitLabel={t("Create branch")}
      size="lg"
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="field-row">
        <label className="field">
          <span className="field__label">{t("Name")}</span>
          <input
            className="input"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={120}
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Type")}</span>
          <select
            className="select"
            name="type"
            value={type}
            onChange={(event) => setType(event.target.value as "alternate" | "experimental")}
          >
            <option value="alternate">{t("alternate")}</option>
            <option value="experimental">{t("experimental")}</option>
          </select>
        </label>
      </div>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={2}
          maxLength={2000}
        />
      </label>
      <div>
        <p className="eyebrow">{t("Selected snapshot items (optional)")}</p>
        <p className="subtle">
          {t(
            "Nothing is inherited automatically. Leave everything unchecked for a fully isolated branch.",
          )}
        </p>
        {items.state.status === "loading" ? (
          <LoadingState label={t("Loading inheritable items.")} compact />
        ) : null}
        {items.state.status === "error" ? (
          <ErrorState
            title={t("Inheritable items unavailable")}
            message={items.state.error.message}
            onRetry={items.reload}
          />
        ) : null}
        {items.state.status === "success" && availableItems.length === 0 ? (
          <p className="subtle">
            {t("No inheritable memories or confirmed canon events exist in the source yet.")}
          </p>
        ) : null}
        {availableItems.length > 0 ? (
          <InheritableItemsChecklist
            items={availableItems}
            selectedKeys={selectedKeys}
            onToggle={toggle}
          />
        ) : null}
      </div>
    </FormDialog>
  );
}

function InheritContinuityDialog({
  target,
  sources,
  onClose,
  onDone,
}: {
  readonly target: ContinuityDto;
  readonly sources: readonly ContinuityDto[];
  readonly onClose: () => void;
  readonly onDone: (count: number) => void;
}) {
  const defaultSource =
    sources.find((item) => item.id === target.parentContinuityId) ?? sources[0] ?? null;
  const [sourceId, setSourceId] = useState(defaultSource?.id ?? "");

  if (defaultSource === null) {
    return (
      <FormDialog
        open
        title={t("Inherit memories")}
        submitLabel={t("Close")}
        onClose={onClose}
        onSubmit={async () => ({ ok: true })}
      >
        <InlineNotice tone="info" title={t("No active source continuity")}>
          {t("There is no other active continuity in this world that could provide a snapshot.")}
        </InlineNotice>
      </FormDialog>
    );
  }

  return (
    <InheritForm
      key={sourceId.length > 0 ? sourceId : defaultSource.id}
      target={target}
      sources={sources}
      sourceId={sourceId.length > 0 ? sourceId : defaultSource.id}
      onSourceChange={setSourceId}
      onClose={onClose}
      onDone={onDone}
    />
  );
}

function InheritForm({
  target,
  sources,
  sourceId,
  onSourceChange,
  onClose,
  onDone,
}: {
  readonly target: ContinuityDto;
  readonly sources: readonly ContinuityDto[];
  readonly sourceId: string;
  readonly onSourceChange: (sourceId: string) => void;
  readonly onClose: () => void;
  readonly onDone: (count: number) => void;
}) {
  const app = useApp();
  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(new Set());
  const itemsLoader = useCallback(
    (signal: AbortSignal) => app.client.listInheritableItems(sourceId, { signal }),
    [app.client, sourceId],
  );
  const items = useApiResource(itemsLoader);
  const availableItems = items.state.status === "success" ? items.state.data.items : [];

  function toggle(key: string): void {
    setSelectedKeys((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function submit(): Promise<FormSubmitResult> {
    const selections: InheritanceSelection[] = availableItems
      .filter((item) => selectedKeys.has(inheritableItemKey(item)))
      .map(selectionFromItem);
    if (selections.length === 0) {
      return { ok: false, message: t("Select at least one item to inherit.") };
    }
    try {
      const result = await app.client.inheritContinuity(target.id, {
        sourceContinuityId: sourceId,
        items: selections,
      });
      onDone(result.inheritances.length);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Inherit into {name}", { name: target.name })}
      description={t(
        "Copies the selected items as immutable snapshots into this continuity. Later changes at the source never mutate the snapshot.",
      )}
      submitLabel={t("Inherit selected")}
      size="lg"
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Source continuity")}</span>
        <select
          className="select"
          name="sourceContinuityId"
          value={sourceId}
          onChange={(event) => onSourceChange(event.target.value)}
        >
          {sources.map((source) => (
            <option key={source.id} value={source.id}>
              {source.name}
            </option>
          ))}
        </select>
      </label>
      {items.state.status === "loading" ? (
        <LoadingState label={t("Loading inheritable items.")} compact />
      ) : null}
      {items.state.status === "error" ? (
        <ErrorState
          title={t("Inheritable items unavailable")}
          message={items.state.error.message}
          onRetry={items.reload}
        />
      ) : null}
      {items.state.status === "success" && availableItems.length === 0 ? (
        <p className="subtle">{t("This source continuity has no eligible items to inherit.")}</p>
      ) : null}
      {availableItems.length > 0 ? (
        <InheritableItemsChecklist
          items={availableItems}
          selectedKeys={selectedKeys}
          onToggle={toggle}
        />
      ) : null}
    </FormDialog>
  );
}

function InheritableItemsChecklist({
  items,
  selectedKeys,
  onToggle,
}: {
  readonly items: readonly InheritableItemDto[];
  readonly selectedKeys: ReadonlySet<string>;
  readonly onToggle: (key: string) => void;
}) {
  return (
    <ul className="chat-context-list" data-testid="inheritable-items">
      {items.map((item) => {
        const key = inheritableItemKey(item);
        return (
          <li key={key} className="chat-memory-item">
            <label className="toggle-field">
              <input
                type="checkbox"
                checked={selectedKeys.has(key)}
                onChange={() => onToggle(key)}
              />
              <span>
                <span className="toggle-field__label">
                  {item.sourceType === "canon_event"
                    ? t("Confirmed canon event")
                    : item.sourceType === "collective_memory"
                      ? t("Collective memory")
                      : t("Individual memory")}
                  {item.scope !== null ? ` · ${t(item.scope)}` : ""}
                </span>
                <span className="toggle-field__hint">{item.summary}</span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

import { useCallback, useState } from "react";
import type {
  AiProviderCapabilitiesDto,
  AiProviderDto,
  AiProviderTestResponse,
  AiProviderTypeDto,
  AiStatusResponse,
  CreateAiProviderRequest,
  UpdateAiProviderRequest,
} from "@narrative/contracts";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { ErrorState } from "../components/ErrorState";
import { FormDialog, type FormSubmitResult } from "../components/FormDialog";
import { LoadingState } from "../components/LoadingState";
import { useToast } from "../components/Toast";
import { mutationFailureView } from "../data/outcomes";
import { useApiResource } from "../data/useApiResource";
import { formatTimestamp } from "../format";
import { useApp } from "../state/app-context";
import { AI_PROVIDER_DEFAULTS, validateProviderForm } from "./aiProviderForm";
import { PageHeader } from "./shared";
import { t } from "../i18n";

export { AI_PROVIDER_DEFAULTS } from "./aiProviderForm";

const PROVIDER_TYPE_OPTIONS: readonly AiProviderTypeDto[] = [
  "openai",
  "openai-compatible",
  "ollama",
];

function providerTypeLabel(type: AiProviderTypeDto): string {
  if (type === "openai") return t("OpenAI");
  if (type === "ollama") return "Ollama";
  return "OpenAI-compatible";
}

function providerTypeDescription(type: AiProviderTypeDto): string {
  if (type === "openai") return t("Official OpenAI API at https://api.openai.com/v1.");
  if (type === "ollama") {
    return t(
      "Local Ollama through its OpenAI-compatible /v1 endpoints (default http://127.0.0.1:11434/v1).",
    );
  }
  return t("Any server that implements OpenAI-compatible /models and /chat/completions.");
}

function CapabilityBadges({
  capabilities,
}: {
  readonly capabilities: AiProviderCapabilitiesDto | undefined;
}) {
  if (capabilities === undefined) {
    return (
      <div className="badge-row">
        <Badge tone="neutral">{t("Capabilities unprobed")}</Badge>
      </div>
    );
  }
  return (
    <div className="badge-row">
      <Badge tone={capabilities.streaming ? "sage" : "terracotta"}>
        {capabilities.streaming ? t("SSE streaming supported") : t("Non-streaming only")}
      </Badge>
      <Badge tone={capabilities.temperature ? "bronze" : "neutral"}>
        {capabilities.temperature ? t("Temperature: supported") : t("Temperature: unsupported")}
      </Badge>
      <Badge tone={capabilities.topP ? "bronze" : "neutral"}>
        {capabilities.topP ? t("Top P: supported") : t("Top P: unsupported")}
      </Badge>
      <Badge tone={capabilities.maxTokens ? "bronze" : "neutral"}>
        {capabilities.maxTokens ? t("Max tokens: supported") : t("Max tokens: unsupported")}
      </Badge>
      {capabilities.probedAt !== null ? (
        <span className="subtle mono">
          {t("Probed {time}", { time: formatTimestamp(capabilities.probedAt) })}
        </span>
      ) : null}
    </div>
  );
}

export function AiProvidersSection() {
  const app = useApp();
  const { client } = app;
  const toast = useToast();

  const providersLoader = useCallback(
    (signal: AbortSignal) => client.listAiProviders({ signal }),
    [client],
  );
  const providers = useApiResource(providersLoader);
  const statusLoader = useCallback(
    (signal: AbortSignal) => client.getAiStatus({ signal }),
    [client],
  );
  const status = useApiResource(statusLoader);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AiProviderDto | null>(null);
  const [deleting, setDeleting] = useState<AiProviderDto | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionErrors, setActionErrors] = useState<Readonly<Record<string, string>>>({});
  const [testResults, setTestResults] = useState<
    Readonly<Record<string, AiProviderTestResponse | { readonly error: string }>>
  >({});

  function reloadAll(): void {
    providers.reload();
    status.reload();
  }

  function setActionError(id: string, message: string | null): void {
    setActionErrors((previous) => {
      const next = { ...previous };
      if (message === null) delete next[id];
      else next[id] = message;
      return next;
    });
  }

  async function activate(provider: AiProviderDto): Promise<void> {
    setBusyId(provider.id);
    setActionError(provider.id, null);
    try {
      await client.activateAiProvider(provider.id);
      toast.notify({
        tone: "success",
        title: t("Active AI provider updated"),
        description: provider.name,
      });
      reloadAll();
    } catch (error) {
      setActionError(provider.id, mutationFailureView(error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function test(provider: AiProviderDto, probeCapabilities = false): Promise<void> {
    setBusyId(provider.id);
    setActionError(provider.id, null);
    try {
      const result = await client.testAiProvider(
        provider.id,
        probeCapabilities ? { probeCapabilities: true } : {},
      );
      setTestResults((previous) => ({ ...previous, [provider.id]: result }));
      toast.notify({
        tone: result.ok ? "success" : "error",
        title: result.ok ? t("Connection successful") : t("Connection failed"),
        description: result.message,
      });
      reloadAll();
    } catch (error) {
      const message = mutationFailureView(error).message;
      setTestResults((previous) => ({ ...previous, [provider.id]: { error: message } }));
      setActionError(provider.id, message);
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete(): Promise<void> {
    if (deleting === null) return;
    setDeletingBusy(true);
    setDeleteError(null);
    try {
      await client.deleteAiProvider(deleting.id);
      toast.notify({
        tone: "success",
        title: t("AI provider deleted"),
        description: deleting.name,
      });
      setDeleting(null);
      reloadAll();
    } catch (error) {
      setDeleteError(mutationFailureView(error).message);
    } finally {
      setDeletingBusy(false);
    }
  }

  const items = providers.state.status === "success" ? providers.state.data.items : [];
  const activeProvider = items.find((provider) => provider.isActive) ?? null;
  const activeStatus: AiStatusResponse | null =
    status.state.status === "success" ? status.state.data : null;

  return (
    <div data-testid="settings-ai">
      <PageHeader
        eyebrow={t("Settings · Workspace")}
        title={t("AI providers")}
        description={t(
          "Configure real server-side AI providers, discover their available models, test connectivity and choose which one answers roleplay replies. Credentials are write-only and never returned to the browser.",
        )}
        actions={
          <>
            <Button
              variant="ghost"
              icon="refresh"
              loading={providers.refreshing || status.refreshing}
              onClick={reloadAll}
            >
              {t("Refresh")}
            </Button>
            <Button variant="primary" icon="plus" onClick={() => setDialogOpen(true)}>
              {t("Add provider")}
            </Button>
          </>
        }
      />

      <div className="settings-stack">
        <section className="settings-card" aria-label={t("Active AI status")}>
          <div className="settings-card__head">
            <div>
              <p className="eyebrow">{t("Active reply engine")}</p>
              <h2 className="settings-card__title">{t("Current AI status")}</h2>
            </div>
            {status.state.status === "loading" ? (
              <Badge>{t("Checking")}</Badge>
            ) : activeStatus?.configured ? (
              <Badge tone="sage" dot>
                {t("Configured")}
              </Badge>
            ) : (
              <Badge tone="terracotta" dot>
                {t("Not configured")}
              </Badge>
            )}
          </div>
          {status.state.status === "loading" ? (
            <LoadingState label={t("Loading AI status.")} compact />
          ) : null}
          {status.state.status === "error" ? (
            <ErrorState
              title={t("AI status unavailable")}
              message={mutationFailureView(status.state.error).message}
              onRetry={status.reload}
            />
          ) : null}
          {activeStatus !== null ? (
            activeStatus.configured ? (
              <dl className="detail-list detail-list--settings">
                <div className="detail-row">
                  <dt>{t("Source")}</dt>
                  <dd>
                    <Badge tone={activeStatus.source === "stored" ? "bronze" : "sage"}>
                      {activeStatus.source === "stored"
                        ? t("Stored provider")
                        : t("Environment fallback")}
                    </Badge>
                  </dd>
                </div>
                <div className="detail-row">
                  <dt>{t("Provider")}</dt>
                  <dd>
                    {activeStatus.providerName ??
                      providerTypeLabel(activeStatus.provider ?? "openai-compatible")}
                    {activeStatus.providerType !== undefined
                      ? ` · ${providerTypeLabel(activeStatus.providerType)}`
                      : ""}
                  </dd>
                </div>
                <div className="detail-row">
                  <dt>{t("Model")}</dt>
                  <dd className="mono">{activeStatus.model}</dd>
                </div>
              </dl>
            ) : (
              <p className="muted">
                {t(
                  "No AI provider is configured. Manual roleplay chat works without AI; add a provider below to enable AI-assisted replies.",
                )}
              </p>
            )
          ) : null}
          {activeStatus?.source === "environment" ? (
            <p className="muted settings-note">
              {t(
                "The active connection comes from server environment variables (NARRATIVE_AI_API_KEY, NARRATIVE_AI_BASE_URL, NARRATIVE_AI_MODEL). Environment credentials are read-only here; adding and activating a stored provider overrides the fallback.",
              )}
            </p>
          ) : null}
          {activeStatus?.source === "stored" && !activeProvider ? (
            <p className="muted settings-note">
              {t(
                "The active provider reported by AI status is not present in the provider list. Refresh to reconcile the view.",
              )}
            </p>
          ) : null}
        </section>

        <section className="settings-card" aria-label={t("Configured AI providers")}>
          <div className="settings-card__head">
            <div>
              <p className="eyebrow">{t("Provider registry")}</p>
              <h2 className="settings-card__title">{t("Configured AI providers")}</h2>
            </div>
            {providers.state.status === "success" ? (
              <Badge>
                {t("{count} provider(s)", { count: providers.state.data.items.length })}
              </Badge>
            ) : null}
          </div>

          {providers.state.status === "loading" ? (
            <LoadingState label={t("Loading AI providers.")} />
          ) : null}
          {providers.state.status === "error" ? (
            <ErrorState
              title={t("AI providers unavailable")}
              message={mutationFailureView(providers.state.error).message}
              onRetry={providers.reload}
            />
          ) : null}
          {providers.state.status === "success" && items.length === 0 ? (
            <div className="provider-empty">
              <p className="muted">
                {t(
                  "No stored provider yet. Add an OpenAI, OpenAI-compatible or local Ollama provider to enable AI replies and model discovery.",
                )}
              </p>
              <Button variant="primary" icon="plus" onClick={() => setDialogOpen(true)}>
                {t("Add provider")}
              </Button>
            </div>
          ) : null}

          {items.length > 0 ? (
            <ul className="provider-list" data-testid="ai-provider-list">
              {items.map((provider) => {
                const busy = busyId === provider.id;
                const result = testResults[provider.id];
                const actionError = actionErrors[provider.id];
                const persistedModels = provider.discoveredModels ?? [];
                return (
                  <li
                    key={provider.id}
                    className="provider-card"
                    data-active={provider.isActive ? "true" : undefined}
                    data-testid={`ai-provider-${provider.id}`}
                  >
                    <div className="provider-card__head">
                      <div>
                        <div className="provider-card__title-row">
                          <h3 className="provider-card__name">{provider.name}</h3>
                          <Badge tone="bronze">{providerTypeLabel(provider.providerType)}</Badge>
                          {provider.isActive ? (
                            <Badge tone="sage" dot>
                              {t("Active")}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="subtle mono provider-card__url">{provider.baseUrl}</p>
                      </div>
                      <span className="mono subtle">
                        {t("v{version}", { version: provider.version })}
                      </span>
                    </div>

                    <dl className="provider-card__meta">
                      <div>
                        <dt>{t("Model")}</dt>
                        <dd className="mono">{provider.model}</dd>
                      </div>
                      <div>
                        <dt>{t("Temperature")}</dt>
                        <dd className="mono">{provider.temperature}</dd>
                      </div>
                      <div>
                        <dt>{t("Top P")}</dt>
                        <dd className="mono">
                          {provider.topP !== undefined && provider.topP !== null
                            ? provider.topP
                            : t("Provider default")}
                        </dd>
                      </div>
                      <div>
                        <dt>{t("Max tokens")}</dt>
                        <dd className="mono">{provider.maxTokens ?? t("Not limited")}</dd>
                      </div>
                      <div>
                        <dt>{t("Context window")}</dt>
                        <dd className="mono">
                          {provider.contextWindow !== undefined && provider.contextWindow !== null
                            ? `${provider.contextWindow}`
                            : t("Default budget (8192)")}
                        </dd>
                      </div>
                      <div>
                        <dt>{t("API key")}</dt>
                        <dd>{provider.hasApiKey ? t("Stored on server") : t("Not required")}</dd>
                      </div>
                    </dl>

                    <CapabilityBadges capabilities={provider.capabilities} />

                    {provider.lastTestedAt !== undefined && provider.lastTestedAt !== null ? (
                      <div
                        className="provider-result"
                        data-ok={String(provider.lastTestStatus === "ok")}
                        role="status"
                      >
                        <p>
                          <strong>
                            {provider.lastTestStatus === "ok"
                              ? t("Last test passed")
                              : t("Last test failed")}
                          </strong>
                          {" · "}
                          {provider.lastTestMessage ?? ""}
                          {provider.lastTestLatencyMs !== undefined &&
                          provider.lastTestLatencyMs !== null
                            ? ` · ${provider.lastTestLatencyMs} ms`
                            : ""}
                          {" · "}
                          <span className="mono subtle">
                            {formatTimestamp(provider.lastTestedAt)}
                          </span>
                        </p>
                        {persistedModels.length > 0 ? (
                          <p className="subtle provider-result__models">
                            {t("Models discovered ({count}): {models}", {
                              count: persistedModels.length,
                              models: persistedModels.slice(0, 8).join(", "),
                            })}
                            {persistedModels.length > 8 ? "…" : ""}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {result !== undefined && provider.lastTestedAt === undefined ? (
                      <div
                        className="provider-result"
                        data-ok={"ok" in result ? String(result.ok) : "false"}
                        role="status"
                      >
                        {"error" in result ? (
                          <p>{result.error}</p>
                        ) : (
                          <>
                            <p>
                              <strong>
                                {result.ok ? t("Connection successful") : t("Connection failed")}
                              </strong>
                              {" · "}
                              {result.message}
                              {result.latencyMs !== null ? ` · ${result.latencyMs} ms` : ""}
                            </p>
                            {result.models.length > 0 ? (
                              <p className="subtle provider-result__models">
                                {t("Models discovered ({count}): {models}", {
                                  count: result.models.length,
                                  models: result.models.slice(0, 8).join(", "),
                                })}
                                {result.models.length > 8 ? "…" : ""}
                              </p>
                            ) : null}
                          </>
                        )}
                      </div>
                    ) : null}

                    {actionError !== undefined ? (
                      <p className="provider-card__error" role="alert">
                        {actionError}
                      </p>
                    ) : null}

                    <div className="provider-card__actions">
                      {!provider.isActive ? (
                        <Button
                          variant="primary"
                          size="sm"
                          icon="check"
                          loading={busy}
                          onClick={() => void activate(provider)}
                        >
                          {t("Activate")}
                        </Button>
                      ) : null}
                      <Button
                        variant="secondary"
                        size="sm"
                        icon="activity"
                        loading={busy}
                        onClick={() => void test(provider, false)}
                      >
                        {t("Test connection")}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon="provider"
                        loading={busy}
                        onClick={() => void test(provider, true)}
                      >
                        {t("Probe streaming & chat")}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon="edit"
                        onClick={() => setEditing(provider)}
                      >
                        {t("Edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon="archive"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleting(provider);
                        }}
                      >
                        {t("Delete")}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}

          <p className="muted settings-note">
            {t(
              "API keys are stored only in the backend database and are never returned by the API, written to logs or included in exports. Model discovery and connection tests call the provider's /models endpoint from the server.",
            )}
          </p>
        </section>
      </div>

      {dialogOpen || editing !== null ? (
        <AiProviderDialog
          key={editing?.id ?? "new-provider"}
          provider={editing}
          onClose={() => {
            setDialogOpen(false);
            setEditing(null);
          }}
          onSaved={(name) => {
            setDialogOpen(false);
            setEditing(null);
            toast.notify({
              tone: "success",
              title: editing !== null ? t("AI provider updated") : t("AI provider created"),
              description: name,
            });
            reloadAll();
          }}
        />
      ) : null}

      {deleting !== null ? (
        <Dialog
          open
          title={t("Delete AI provider")}
          description={t(
            "The stored provider and its server-side API key will be removed. If it was active, AI replies fall back to the environment configuration or become unconfigured.",
          )}
          onClose={() => {
            if (!deletingBusy) setDeleting(null);
          }}
          size="sm"
          footer={
            <div className="form__actions">
              <Button variant="ghost" disabled={deletingBusy} onClick={() => setDeleting(null)}>
                {t("Cancel")}
              </Button>
              <Button variant="danger" loading={deletingBusy} onClick={() => void confirmDelete()}>
                {t("Delete provider")}
              </Button>
            </div>
          }
        >
          <p className="muted">
            {t("Delete {name}? This action cannot be undone.", { name: deleting.name })}
          </p>
          {deleteError !== null ? (
            <ErrorState title={t("Delete failed")} message={deleteError} />
          ) : null}
        </Dialog>
      ) : null}
    </div>
  );
}

function AiProviderDialog({
  provider,
  onClose,
  onSaved,
}: {
  readonly provider: AiProviderDto | null;
  readonly onClose: () => void;
  readonly onSaved: (name: string) => void;
}) {
  const app = useApp();
  const { client } = app;
  const [name, setName] = useState(provider?.name ?? "");
  const [providerType, setProviderType] = useState<AiProviderTypeDto>(
    provider?.providerType ?? "openai-compatible",
  );
  const [baseUrl, setBaseUrl] = useState(
    provider?.baseUrl ?? AI_PROVIDER_DEFAULTS["openai-compatible"],
  );
  const [apiKey, setApiKey] = useState("");
  const [clearKey, setClearKey] = useState(false);
  const [model, setModel] = useState(provider?.model ?? "");
  const [temperature, setTemperature] = useState(String(provider?.temperature ?? 0.7));
  const [topP, setTopP] = useState(
    provider?.topP !== null && provider?.topP !== undefined ? String(provider.topP) : "",
  );
  const [maxTokens, setMaxTokens] = useState(
    provider?.maxTokens !== null && provider?.maxTokens !== undefined
      ? String(provider.maxTokens)
      : "",
  );
  const [contextWindow, setContextWindow] = useState(
    provider?.contextWindow !== null && provider?.contextWindow !== undefined
      ? String(provider.contextWindow)
      : "",
  );

  const [discovering, setDiscovering] = useState(false);
  const [models, setModels] = useState<readonly string[]>(provider?.discoveredModels ?? []);
  const [modelsMessage, setModelsMessage] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<
    AiProviderTestResponse | { readonly error: string } | null
  >(null);

  const probedCapabilities =
    testResult !== null && "capabilities" in testResult && testResult.capabilities !== undefined
      ? testResult.capabilities
      : provider?.capabilities;
  const supportsTemperature = probedCapabilities?.temperature !== false;
  const supportsTopP = probedCapabilities?.topP !== false;
  const supportsMaxTokens = probedCapabilities?.maxTokens !== false;

  function changeType(next: AiProviderTypeDto): void {
    const previousDefault = AI_PROVIDER_DEFAULTS[providerType];
    setProviderType(next);
    if (baseUrl.trim() === "" || baseUrl.trim().replace(/\/+$/, "") === previousDefault) {
      setBaseUrl(AI_PROVIDER_DEFAULTS[next]);
    }
    setModels([]);
    setModelsMessage(null);
  }

  async function discoverModels(): Promise<void> {
    if (provider === null) return;
    setDiscovering(true);
    setModelsMessage(null);
    try {
      const response = await client.listAiProviderModels(provider.id);
      setModels(response.models);
      if (response.models.length === 0) {
        setModelsMessage(t("The provider returned an empty model list."));
      } else {
        setModelsMessage(
          t("Discovered {count} model(s). Select one to use it as the model.", {
            count: response.models.length,
          }),
        );
      }
    } catch (error) {
      setModels([]);
      setModelsMessage(mutationFailureView(error).message);
    } finally {
      setDiscovering(false);
    }
  }

  async function testSavedProvider(probeCapabilities: boolean): Promise<void> {
    if (provider === null) return;
    setTesting(true);
    setTestResult(null);
    try {
      const response = await client.testAiProvider(
        provider.id,
        probeCapabilities ? { probeCapabilities: true } : {},
      );
      setTestResult(response);
      if (response.models.length > 0) {
        setModels(response.models);
      }
    } catch (error) {
      setTestResult({ error: mutationFailureView(error).message });
    } finally {
      setTesting(false);
    }
  }

  async function submit(): Promise<FormSubmitResult> {
    const validation = validateProviderForm({
      name,
      baseUrl,
      model,
      temperature,
      topP,
      maxTokens,
      contextWindow,
    });
    if (!validation.ok) {
      return { ok: false, message: t(validation.errorKey) };
    }
    const parsed = validation.value;

    try {
      if (provider === null) {
        const input: CreateAiProviderRequest = {
          name: parsed.name,
          providerType,
          baseUrl: parsed.baseUrl,
          model: parsed.model,
          temperature: parsed.temperature,
          topP: parsed.topP,
          maxTokens: parsed.maxTokens,
          contextWindow: parsed.contextWindow,
          ...(apiKey.trim().length > 0 ? { apiKey: apiKey.trim() } : {}),
        };
        const created = await client.createAiProvider(input);
        onSaved(created.name);
      } else {
        const input: UpdateAiProviderRequest = {
          expectedVersion: provider.version,
          name: parsed.name,
          providerType,
          baseUrl: parsed.baseUrl,
          model: parsed.model,
          temperature: parsed.temperature,
          topP: parsed.topP,
          maxTokens: parsed.maxTokens,
          contextWindow: parsed.contextWindow,
          ...(clearKey
            ? { apiKey: null }
            : apiKey.trim().length > 0
              ? { apiKey: apiKey.trim() }
              : {}),
        };
        const updated = await client.updateAiProvider(provider.id, input);
        onSaved(updated.name);
      }
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={provider === null ? t("Add AI provider") : t("Edit AI provider")}
      description={t(
        "Provider settings are stored server-side. The API key is write-only: it is never returned by the API after saving.",
      )}
      submitLabel={provider === null ? t("Create provider") : t("Save changes")}
      onClose={onClose}
      onSubmit={submit}
      size="lg"
    >
      <label className="field">
        <span className="field__label">{t("Provider name")}</span>
        <input
          className="input"
          name="providerName"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={120}
          required
          autoComplete="off"
          placeholder={t("For example: Local Ollama")}
        />
      </label>

      <label className="field">
        <span className="field__label">{t("Connection type")}</span>
        <select
          className="select"
          name="providerType"
          value={providerType}
          onChange={(event) => changeType(event.target.value as AiProviderTypeDto)}
        >
          {PROVIDER_TYPE_OPTIONS.map((type) => (
            <option key={type} value={type}>
              {providerTypeLabel(type)}
            </option>
          ))}
        </select>
        <span className="field__hint">{providerTypeDescription(providerType)}</span>
      </label>

      <label className="field">
        <span className="field__label">{t("Base URL")}</span>
        <input
          className="input"
          name="baseUrl"
          type="url"
          value={baseUrl}
          onChange={(event) => setBaseUrl(event.target.value)}
          maxLength={2000}
          required
          autoComplete="off"
          placeholder={AI_PROVIDER_DEFAULTS[providerType]}
        />
        <span className="field__hint">
          {t(
            "Base URL of the OpenAI-compatible API (usually ends in /v1). Trailing slashes are normalized by the server.",
          )}
        </span>
      </label>

      <label className="field">
        <span className="field__label">{t("API key (optional)")}</span>
        <input
          className="input"
          name="apiKey"
          type="password"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          maxLength={4096}
          autoComplete="new-password"
          disabled={clearKey}
          placeholder={
            provider?.hasApiKey
              ? t("Leave blank to keep the stored key")
              : t("Optional for OpenAI-compatible and local providers")
          }
        />
        <span className="field__hint">
          {t(
            "Sent only to the backend over the API request; stored server-side and never shown again. Leave blank when editing to keep the current key.",
          )}
        </span>
      </label>

      {provider?.hasApiKey ? (
        <label className="toggle-field">
          <input
            type="checkbox"
            checked={clearKey}
            onChange={(event) => {
              setClearKey(event.target.checked);
              if (event.target.checked) setApiKey("");
            }}
          />
          <span>
            <span className="toggle-field__label">{t("Remove stored API key")}</span>
            <span className="toggle-field__hint">
              {t("Saves apiKey as null so requests are sent without authorization.")}
            </span>
          </span>
        </label>
      ) : null}

      <label className="field">
        <span className="field__label">{t("Model")}</span>
        <input
          className="input"
          name="model"
          value={model}
          onChange={(event) => setModel(event.target.value)}
          maxLength={200}
          required
          autoComplete="off"
          placeholder={providerType === "ollama" ? "llama3.1" : "gpt-4o-mini"}
        />
        <span className="field__hint">
          {t("Exact model identifier sent to the provider in chat/completions requests.")}
        </span>
      </label>

      <div className="provider-discovery">
        <div className="provider-discovery__row">
          <Button
            variant="secondary"
            size="sm"
            icon="refresh"
            loading={discovering}
            disabled={provider === null}
            onClick={() => void discoverModels()}
          >
            {t("Discover models")}
          </Button>
          {provider !== null ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                icon="activity"
                loading={testing}
                onClick={() => void testSavedProvider(false)}
              >
                {t("Test saved connection")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon="provider"
                loading={testing}
                onClick={() => void testSavedProvider(true)}
              >
                {t("Probe streaming & chat")}
              </Button>
            </>
          ) : null}
        </div>
        {provider === null ? (
          <p className="field__hint">
            {t(
              "Discovery queries /models for a saved provider using its stored credentials. Save this provider first, then edit it or use the card actions to discover models and test the connection.",
            )}
          </p>
        ) : (
          <p className="field__hint">
            {t(
              "Discovery and connection tests use the currently saved provider configuration, not unsaved form edits.",
            )}
          </p>
        )}
        <CapabilityBadges capabilities={probedCapabilities} />
        {modelsMessage !== null ? (
          <p className="field__hint" role="status">
            {modelsMessage}
          </p>
        ) : null}
        {models.length > 0 ? (
          <label className="field">
            <span className="field__label">{t("Available models")}</span>
            <select
              className="select"
              value={models.includes(model) ? model : ""}
              onChange={(event) => {
                if (event.target.value.length > 0) setModel(event.target.value);
              }}
            >
              <option value="">{t("Select a discovered model")}</option>
              {models.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {testResult !== null ? (
          <div
            className="provider-result"
            data-ok={"ok" in testResult ? String(testResult.ok) : "false"}
            role="status"
          >
            {"error" in testResult ? (
              <p>{testResult.error}</p>
            ) : (
              <>
                <p>
                  <strong>
                    {testResult.ok ? t("Connection successful") : t("Connection failed")}
                  </strong>
                  {" · "}
                  {testResult.message}
                  {testResult.latencyMs !== null ? ` · ${testResult.latencyMs} ms` : ""}
                </p>
                {testResult.models.length > 0 ? (
                  <p className="subtle provider-result__models">
                    {t("Models discovered ({count}): {models}", {
                      count: testResult.models.length,
                      models: testResult.models.slice(0, 8).join(", "),
                    })}
                  </p>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </div>

      <div className="form-row">
        <label className="field">
          <span className="field__label">{t("Temperature")}</span>
          <input
            className="input"
            name="temperature"
            type="number"
            min={0}
            max={2}
            step={0.1}
            value={temperature}
            disabled={!supportsTemperature}
            onChange={(event) => setTemperature(event.target.value)}
            required
          />
          <span className="field__hint">
            {supportsTemperature
              ? t("Between 0 and 2. Default 0.7.")
              : t("Disabled: this provider reported no temperature support.")}
          </span>
        </label>
        <label className="field">
          <span className="field__label">{t("Top P (optional)")}</span>
          <input
            className="input"
            name="topP"
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={topP}
            disabled={!supportsTopP}
            onChange={(event) => setTopP(event.target.value)}
            placeholder={t("Provider default")}
          />
          <span className="field__hint">
            {supportsTopP
              ? t("Between 0 and 1, or blank to use the provider default.")
              : t("Disabled: this provider reported no top_p support.")}
          </span>
        </label>
        <label className="field">
          <span className="field__label">{t("Max tokens (optional)")}</span>
          <input
            className="input"
            name="maxTokens"
            type="number"
            min={64}
            max={32768}
            step={1}
            value={maxTokens}
            disabled={!supportsMaxTokens}
            onChange={(event) => setMaxTokens(event.target.value)}
            placeholder={t("Not limited")}
          />
          <span className="field__hint">
            {supportsMaxTokens
              ? t("Integer between 64 and 32768, or blank for no explicit limit.")
              : t("Disabled: this provider reported no max_tokens support.")}
          </span>
        </label>
        <label className="field">
          <span className="field__label">{t("Context window (optional)")}</span>
          <input
            className="input"
            name="contextWindow"
            type="number"
            min={256}
            max={10000000}
            step={1}
            value={contextWindow}
            onChange={(event) => setContextWindow(event.target.value)}
            placeholder={t("Default budget (8192)")}
          />
          <span className="field__hint">
            {t("Used to size recent history vs. narrative memory summaries.")}
          </span>
        </label>
      </div>
    </FormDialog>
  );
}

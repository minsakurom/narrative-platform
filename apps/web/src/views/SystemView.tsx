import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { ErrorPanel } from "../components/ErrorPanel";
import { LoadingState } from "../components/LoadingState";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { PageHeader } from "./shared";
import { t } from "../i18n";

interface SystemViewProps {
  readonly state: ConnectionState;
  readonly apiBaseUrl: string;
  readonly onRefresh: () => void;
}

/** Foundation system view preserved from the pre-VIS-001 app and reachable at #/system. */
export function SystemView({ state, apiBaseUrl, onRefresh }: SystemViewProps) {
  return (
    <div className="page-scroll">
      <main id="main-content" className="page" tabIndex={-1} data-testid="system-view">
        <PageHeader
          eyebrow={t("Foundation diagnostics")}
          title={t("System")}
          description={t(
            "Runtime, environment and backend capabilities reported by GET /api/v1/system/info. Planned capabilities are shown as planned rather than hidden.",
          )}
          actions={
            state.status === "connected" ? (
              <Button variant="secondary" icon="refresh" onClick={onRefresh}>
                {t("Refresh status")}
              </Button>
            ) : undefined
          }
        />

        <section className="card" aria-labelledby="system-runtime-title">
          <div className="card-header">
            <div>
              <p className="section-label">{t("System information")}</p>
              <h2 id="system-runtime-title" className="card__title editorial">
                {t("Runtime and capabilities")}
              </h2>
            </div>
          </div>

          <p className="muted">
            {t("Fetched from")}{" "}
            <span className="mono" data-testid="backend-url">
              {apiBaseUrl}
            </span>{" "}
            {t("through the shared API client and validated against shared contracts.")}
          </p>

          {state.status === "checking" ? (
            <LoadingState label={t("Loading system information…")} />
          ) : null}

          {state.status === "error" ? (
            <ErrorPanel
              failure={state.error}
              onRetry={onRefresh}
              title={t("System information unavailable")}
            />
          ) : null}

          {state.status === "connected" ? (
            <div data-testid="system-info">
              <dl className="meta-grid">
                <div>
                  <dt>{t("Application")}</dt>
                  <dd className="mono">{state.systemInfo.application}</dd>
                </div>
                <div>
                  <dt>{t("Version")}</dt>
                  <dd>{state.systemInfo.version}</dd>
                </div>
                <div>
                  <dt>{t("Runtime")}</dt>
                  <dd className="mono" data-testid="system-runtime">
                    {state.systemInfo.runtimeVersion}
                  </dd>
                </div>
                <div>
                  <dt>{t("Environment")}</dt>
                  <dd data-testid="system-environment">{state.systemInfo.environment}</dd>
                </div>
              </dl>

              <h3 className="section-subtitle">{t("Capabilities")}</h3>
              <ul className="capability-list" data-testid="capability-list">
                {state.systemInfo.capabilities.map((capability) => (
                  <li key={capability.id} className="capability">
                    <div className="capability-head">
                      <strong>{capability.name}</strong>
                      <Badge
                        tone={
                          capability.status === "available"
                            ? "sage"
                            : capability.status === "planned"
                              ? "neutral"
                              : "warning"
                        }
                        dot
                      >
                        {t(capability.status)}
                      </Badge>
                    </div>
                    <p className="muted">{capability.description}</p>
                    <code className="mono">{capability.id}</code>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}

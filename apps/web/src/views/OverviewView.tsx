import { APPLICATION_NAME } from "@narrative/contracts";
import { Button } from "../components/Button";
import { ErrorPanel } from "../components/ErrorPanel";
import { LoadingState } from "../components/LoadingState";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { PageHeader } from "./shared";
import { t } from "../i18n";

interface OverviewViewProps {
  readonly state: ConnectionState;
  readonly apiBaseUrl: string;
  readonly onRefresh: () => void;
}

/** Foundation overview preserved from the pre-VIS-001 app and reachable at #/overview. */
export function OverviewView({ state, apiBaseUrl, onRefresh }: OverviewViewProps) {
  return (
    <div className="page-scroll">
      <main id="main-content" className="page" tabIndex={-1} data-testid="overview-view">
        <PageHeader
          eyebrow={t("Foundation diagnostics")}
          title={t("Overview")}
          description={t(
            "Original foundation view: application identity, backend connection, health timestamp and contract validation. Kept intact for compatibility.",
          )}
        />
        <div className="legacy-grid">
          <section className="card" aria-labelledby="overview-identity-title">
            <p className="section-label">{t("Application identity")}</p>
            <h2 id="overview-identity-title" className="card__title editorial">
              {t("Narrative Platform")}
            </h2>
            <p className="muted">
              {t(
                "Modular narrative creation and simulation platform. The application shell now integrates Studio, Observatory and Archive perspectives over the same shared contracts, backend API and web client.",
              )}
            </p>
            <dl className="meta-grid">
              <div>
                <dt>{t("Application id")}</dt>
                <dd className="mono">{APPLICATION_NAME}</dd>
              </div>
              <div>
                <dt>{t("Backend version")}</dt>
                <dd>
                  {state.status === "connected" ? (
                    <span className="mono" data-testid="health-version">
                      {state.health.version}
                    </span>
                  ) : (
                    t("Pending backend response")
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className="card" aria-labelledby="overview-connection-title">
            <div className="card-header">
              <div>
                <p className="section-label">{t("Backend connection")}</p>
                <h2 id="overview-connection-title" className="card__title editorial">
                  {t("System status")}
                </h2>
              </div>
              {state.status === "connected" ? (
                <Button variant="secondary" icon="refresh" onClick={onRefresh}>
                  {t("Refresh status")}
                </Button>
              ) : null}
            </div>

            <dl className="meta-grid">
              <div>
                <dt>{t("Backend URL")}</dt>
                <dd className="mono" data-testid="backend-url">
                  {apiBaseUrl}
                </dd>
              </div>
              {state.status === "connected" ? (
                <>
                  <div>
                    <dt>{t("Health status")}</dt>
                    <dd data-testid="health-status">{state.health.status}</dd>
                  </div>
                  <div>
                    <dt>{t("Server timestamp")}</dt>
                    <dd className="mono">{state.health.timestamp}</dd>
                  </div>
                  <div>
                    <dt>{t("Last checked")}</dt>
                    <dd className="mono">{state.checkedAt}</dd>
                  </div>
                </>
              ) : null}
            </dl>

            {state.status === "checking" ? (
              <LoadingState label={t("Contacting the backend and validating shared contracts…")} />
            ) : null}

            {state.status === "error" ? (
              <ErrorPanel failure={state.error} onRetry={onRefresh} />
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}

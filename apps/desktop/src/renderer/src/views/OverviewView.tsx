import { APPLICATION_NAME } from "@narrative/contracts";
import { ErrorPanel } from "../components/ErrorPanel";
import type { DesktopBackendState } from "../hooks/useDesktopBackend";

interface OverviewViewProps {
  readonly state: DesktopBackendState;
  readonly onRefresh: () => void;
}

export function OverviewView({ state, onRefresh }: OverviewViewProps) {
  const appInfo = state.status === "checking" ? null : state.appInfo;

  return (
    <div className="view-grid">
      <section className="card">
        <p className="section-label">Application identity</p>
        <h2>Narrative Platform</h2>
        <p className="muted">
          Desktop client for the modular narrative creation and simulation platform. This foundation
          build renders the UI in a sandboxed renderer and reaches the backend only through the
          validated main-process IPC bridge.
        </p>
        <dl className="meta-grid">
          <div>
            <dt>Application id</dt>
            <dd className="mono">{APPLICATION_NAME}</dd>
          </div>
          <div>
            <dt>Desktop version</dt>
            <dd data-testid="desktop-version">{appInfo ? appInfo.version : "Pending"}</dd>
          </div>
          <div>
            <dt>Platform</dt>
            <dd className="mono">
              {appInfo ? `${appInfo.platform} / ${appInfo.arch}` : "Pending"}
            </dd>
          </div>
          <div>
            <dt>Electron</dt>
            <dd className="mono">{appInfo ? appInfo.electronVersion : "Pending"}</dd>
          </div>
          <div>
            <dt>Chromium</dt>
            <dd className="mono">{appInfo ? appInfo.chromeVersion : "Pending"}</dd>
          </div>
          <div>
            <dt>Node.js (main)</dt>
            <dd className="mono">{appInfo ? appInfo.nodeVersion : "Pending"}</dd>
          </div>
        </dl>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <p className="section-label">Backend connection</p>
            <h2>System status</h2>
          </div>
          {state.status === "connected" ? (
            <button type="button" className="button button--secondary" onClick={onRefresh}>
              Refresh status
            </button>
          ) : null}
        </div>

        <dl className="meta-grid">
          <div>
            <dt>Backend URL</dt>
            <dd className="mono" data-testid="backend-url">
              {appInfo ? appInfo.backendBaseUrl : "Pending"}
            </dd>
          </div>
          {state.status === "connected" ? (
            <>
              <div>
                <dt>Health status</dt>
                <dd data-testid="health-status">{state.health.status}</dd>
              </div>
              <div>
                <dt>Backend version</dt>
                <dd data-testid="health-version">{state.health.version}</dd>
              </div>
              <div>
                <dt>Server timestamp</dt>
                <dd className="mono">{state.health.timestamp}</dd>
              </div>
              <div>
                <dt>Last checked</dt>
                <dd className="mono">{state.checkedAt}</dd>
              </div>
            </>
          ) : null}
        </dl>

        {state.status === "checking" ? (
          <p className="notice" role="status">
            Contacting the backend through the desktop main process and validating shared
            contracts...
          </p>
        ) : null}

        {state.status === "error" ? <ErrorPanel failure={state.error} onRetry={onRefresh} /> : null}
      </section>
    </div>
  );
}

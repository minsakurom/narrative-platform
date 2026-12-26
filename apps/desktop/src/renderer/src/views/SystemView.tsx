import { ErrorPanel } from "../components/ErrorPanel";
import type { DesktopBackendState } from "../hooks/useDesktopBackend";

interface SystemViewProps {
  readonly state: DesktopBackendState;
  readonly onRefresh: () => void;
}

export function SystemView({ state, onRefresh }: SystemViewProps) {
  return (
    <div className="view-grid">
      <section className="card card--wide">
        <div className="card-header">
          <div>
            <p className="section-label">System information</p>
            <h2>Runtime and capabilities</h2>
          </div>
          {state.status === "connected" ? (
            <button type="button" className="button button--secondary" onClick={onRefresh}>
              Refresh status
            </button>
          ) : null}
        </div>

        <p className="muted">
          Requested by the Electron main process from the configured backend and validated against
          the shared contracts before crossing the IPC boundary.
        </p>

        {state.status === "checking" ? (
          <p className="notice" role="status">
            Loading system information...
          </p>
        ) : null}

        {state.status === "error" ? (
          <ErrorPanel
            failure={state.error}
            onRetry={onRefresh}
            title="System information unavailable"
          />
        ) : null}

        {state.status === "connected" ? (
          <div data-testid="system-info">
            <dl className="meta-grid">
              <div>
                <dt>Application</dt>
                <dd className="mono">{state.systemInfo.application}</dd>
              </div>
              <div>
                <dt>Version</dt>
                <dd>{state.systemInfo.version}</dd>
              </div>
              <div>
                <dt>Runtime</dt>
                <dd className="mono" data-testid="system-runtime">
                  {state.systemInfo.runtimeVersion}
                </dd>
              </div>
              <div>
                <dt>Environment</dt>
                <dd data-testid="system-environment">{state.systemInfo.environment}</dd>
              </div>
            </dl>

            <h3>Capabilities</h3>
            <ul className="capability-list" data-testid="capability-list">
              {state.systemInfo.capabilities.map((capability) => (
                <li key={capability.id} className="capability">
                  <div className="capability-head">
                    <strong>{capability.name}</strong>
                    <span className={`pill pill--${capability.status}`}>{capability.status}</span>
                  </div>
                  <p>{capability.description}</p>
                  <code>{capability.id}</code>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}

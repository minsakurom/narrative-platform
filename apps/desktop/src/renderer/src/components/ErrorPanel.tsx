import type { DesktopBackendFailure } from "../hooks/useDesktopBackend";

interface ErrorPanelProps {
  readonly failure: DesktopBackendFailure;
  readonly onRetry: () => void;
  readonly title?: string;
}

export function ErrorPanel({
  failure,
  onRetry,
  title = "Backend connection failed",
}: ErrorPanelProps) {
  return (
    <div className="error-panel" role="alert" data-testid="connection-error">
      <h3>{title}</h3>
      <p className="error-message">{failure.message}</p>
      <dl className="meta-grid">
        <div>
          <dt>Error kind</dt>
          <dd className="mono">{failure.kind}</dd>
        </div>
        {failure.status !== undefined ? (
          <div>
            <dt>HTTP status</dt>
            <dd className="mono">{failure.status}</dd>
          </div>
        ) : null}
        {failure.code !== undefined ? (
          <div>
            <dt>Error code</dt>
            <dd className="mono">{failure.code}</dd>
          </div>
        ) : null}
      </dl>
      <button type="button" className="button" onClick={onRetry}>
        Retry connection
      </button>
    </div>
  );
}

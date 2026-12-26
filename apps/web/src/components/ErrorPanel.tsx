import type { ConnectionFailure } from "../hooks/useBackendConnection";
import { t } from "../i18n";

interface ErrorPanelProps {
  readonly failure: ConnectionFailure;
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
      <h3>{t(title)}</h3>
      <p className="error-message">{t(failure.message)}</p>
      <dl className="meta-grid">
        <div>
          <dt>{t("Error kind")}</dt>
          <dd className="mono">{failure.kind}</dd>
        </div>
        {failure.status !== undefined ? (
          <div>
            <dt>{t("HTTP status")}</dt>
            <dd className="mono">{failure.status}</dd>
          </div>
        ) : null}
        {failure.code !== undefined ? (
          <div>
            <dt>{t("Error code")}</dt>
            <dd className="mono">{failure.code}</dd>
          </div>
        ) : null}
        {failure.requestId !== undefined ? (
          <div>
            <dt>{t("Request ID")}</dt>
            <dd className="mono">{failure.requestId}</dd>
          </div>
        ) : null}
      </dl>
      <button type="button" className="button" onClick={onRetry}>
        {t("Retry connection")}
      </button>
    </div>
  );
}

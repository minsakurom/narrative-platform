import { Icon } from "./Icon";
import { t } from "../i18n";

export interface ErrorStateDetail {
  readonly label: string;
  readonly value: string;
}

export interface ErrorStateProps {
  readonly title?: string;
  readonly message: string;
  readonly details?: readonly ErrorStateDetail[];
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
  readonly className?: string;
  readonly tone?: "error" | "warning";
  readonly testId?: string;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  details = [],
  onRetry,
  retryLabel = "Retry",
  className,
  tone = "error",
  testId,
}: ErrorStateProps) {
  const classes = ["error-state", className].filter(Boolean).join(" ");
  return (
    <div
      className={classes}
      data-tone={tone}
      role={tone === "warning" ? "status" : "alert"}
      data-testid={testId}
    >
      <span className="error-state__icon" aria-hidden="true">
        <Icon name={tone === "warning" ? "info" : "alert"} size={18} />
      </span>
      <div className="error-state__body">
        <h3 className="error-state__title">{t(title)}</h3>
        <p className="error-state__message">{t(message)}</p>
        {details.length > 0 ? (
          <dl className="error-state__meta">
            {details.map((detail) => (
              <div key={detail.label} className="error-state__meta-row">
                <dt>{t(detail.label)}</dt>
                <dd className="mono">{detail.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {onRetry !== undefined ? (
          <button type="button" className="btn" data-variant="secondary" onClick={onRetry}>
            <span className="btn__label">{t(retryLabel)}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

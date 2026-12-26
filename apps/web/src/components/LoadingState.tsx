import { t } from "../i18n";

export interface LoadingStateProps {
  readonly label?: string;
  readonly compact?: boolean;
  readonly className?: string;
}

export function LoadingState({
  label = "Loading…",
  compact = false,
  className,
}: LoadingStateProps) {
  const classes = ["loading-state", className].filter(Boolean).join(" ");
  return (
    <div
      className={classes}
      data-compact={compact ? "true" : undefined}
      role="status"
      aria-live="polite"
    >
      <span className="loading-state__indicator" aria-hidden="true" />
      <span>{t(label)}</span>
    </div>
  );
}

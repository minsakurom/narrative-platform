import type { ConnectionState } from "../hooks/useBackendConnection";
import { t } from "../i18n";

interface ConnectionBadgeProps {
  readonly state: ConnectionState;
  readonly configured: boolean;
}

export function ConnectionBadge({ state, configured }: ConnectionBadgeProps) {
  const label = !configured
    ? t("Not configured")
    : state.status === "connected"
      ? t("Connected")
      : state.status === "error"
        ? t("Unavailable")
        : t("Checking");
  const tone =
    !configured || state.status === "error"
      ? "danger"
      : state.status === "connected"
        ? "ok"
        : "pending";

  return (
    <div className={`status-badge status-badge--${tone}`} role="status" aria-live="polite">
      <span className="status-dot" aria-hidden="true" />
      <span>{t("Backend")}</span>
      <strong data-testid="connection-status">{label}</strong>
    </div>
  );
}

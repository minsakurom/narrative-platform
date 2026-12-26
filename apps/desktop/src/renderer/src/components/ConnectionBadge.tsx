import type { DesktopBackendState } from "../hooks/useDesktopBackend";

export function ConnectionBadge({ state }: { readonly state: DesktopBackendState }) {
  const label =
    state.status === "connected"
      ? "Connected"
      : state.status === "error"
        ? "Unavailable"
        : "Checking";
  const tone =
    state.status === "connected" ? "ok" : state.status === "error" ? "danger" : "pending";

  return (
    <div className={`status-badge status-badge--${tone}`} role="status" aria-live="polite">
      <span className="status-dot" aria-hidden="true" />
      <span>Backend</span>
      <strong data-testid="connection-status">{label}</strong>
    </div>
  );
}

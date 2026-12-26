import type { ReactNode } from "react";
import { IconButton } from "./IconButton";
import { t } from "../i18n";

export interface InspectorPanelProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly className?: string;
}

export function InspectorPanel({
  title,
  subtitle,
  onClose,
  children,
  footer,
  className,
}: InspectorPanelProps) {
  const classes = ["inspector-panel", className].filter(Boolean).join(" ");
  return (
    <aside className={classes} aria-label={t("Inspector")} data-testid="inspector-panel">
      <header className="panel-header">
        <div className="panel-header__text">
          <p className="panel-kicker">{t("Inspector")}</p>
          <h2 className="panel-title">{t(title)}</h2>
          {subtitle !== undefined ? <p className="panel-subtitle">{t(subtitle)}</p> : null}
        </div>
        <IconButton
          label={t("Close inspector")}
          icon="close"
          onClick={onClose}
          tooltipSide="left"
        />
      </header>
      <div className="panel-body">{children}</div>
      {footer !== undefined ? <footer className="panel-footer">{footer}</footer> : null}
    </aside>
  );
}

export interface ActivityPanelProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly onClose: () => void;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly children: ReactNode;
  readonly className?: string;
}

export function ActivityPanel({
  title = "Recent events",
  subtitle,
  onClose,
  onRefresh,
  refreshing = false,
  children,
  className,
}: ActivityPanelProps) {
  const classes = ["activity-panel", className].filter(Boolean).join(" ");
  return (
    <aside className={classes} aria-label={t("Activity")} data-testid="activity-panel">
      <header className="panel-header">
        <div className="panel-header__text">
          <p className="panel-kicker">{t("Activity")}</p>
          <h2 className="panel-title">{t(title)}</h2>
          {subtitle !== undefined ? <p className="panel-subtitle">{t(subtitle)}</p> : null}
        </div>
        <div className="panel-header__actions">
          {onRefresh !== undefined ? (
            <IconButton
              label={t("Refresh activity")}
              icon="refresh"
              loading={refreshing}
              onClick={onRefresh}
              tooltipSide="left"
            />
          ) : null}
          <IconButton
            label={t("Close activity panel")}
            icon="close"
            onClick={onClose}
            tooltipSide="left"
          />
        </div>
      </header>
      <div className="panel-body">{children}</div>
    </aside>
  );
}

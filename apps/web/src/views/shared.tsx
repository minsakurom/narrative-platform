import type { ReactNode } from "react";
import type { EventDto } from "@narrative/contracts";
import { Icon } from "../components/Icon";
import { formatTimestamp } from "../format";
import { t } from "../i18n";

export interface PageHeaderProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly description?: string;
  readonly actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        <p className="eyebrow">{t(eyebrow)}</p>
        <h1>{t(title)}</h1>
        {description !== undefined ? (
          <p className="page-header__description">{t(description)}</p>
        ) : null}
      </div>
      {actions !== undefined ? <div className="page-header__actions">{actions}</div> : null}
    </header>
  );
}

export function NoWorldState({ hint }: { readonly hint?: string }) {
  return (
    <div className="state-panel">
      <span className="empty-state__icon" aria-hidden="true">
        <Icon name="world" size={22} />
      </span>
      <h2 className="empty-state__title">{t("No world selected")}</h2>
      <p className="empty-state__description">
        {t(
          hint ??
            "Choose a world in the workspace selector, or create a universe and world in Studio first.",
        )}
      </p>
      <div className="empty-state__actions">
        <a className="btn" data-variant="primary" href="#/studio/worlds">
          <span className="btn__label">{t("Open Studio · Worlds")}</span>
        </a>
        <a className="btn" data-variant="ghost" href="#/settings/workspace">
          <span className="btn__label">{t("Workspace settings")}</span>
        </a>
      </div>
    </div>
  );
}

export function InlineNotice({
  tone = "warning",
  title,
  children,
}: {
  readonly tone?: "warning" | "info" | "error";
  readonly title: string;
  readonly children?: ReactNode;
}) {
  return (
    <div className="inline-notice" data-tone={tone} role={tone === "error" ? "alert" : "status"}>
      <span className="inline-notice__icon" aria-hidden="true">
        <Icon name={tone === "error" ? "alert" : "info"} size={16} />
      </span>
      <div>
        <p className="inline-notice__title">{t(title)}</p>
        {children !== undefined ? <div className="inline-notice__body">{children}</div> : null}
      </div>
    </div>
  );
}

export function WorldNote({
  name,
  canonVersion,
}: {
  readonly name: string;
  readonly canonVersion: number;
}) {
  return (
    <p className="context-note" data-testid="world-context-note">
      <span className="context-note__label">{t("World context")}</span>
      <span className="context-note__value editorial">{name}</span>
      <span className="mono subtle">
        {t("canon v")}
        {canonVersion}
      </span>
    </p>
  );
}

export function EventFeed({
  events,
  emptyLabel = t("No events have been recorded."),
  compact = false,
}: {
  readonly events: readonly EventDto[];
  readonly emptyLabel?: string;
  readonly compact?: boolean;
}) {
  if (events.length === 0) {
    return <p className="subtle event-feed__empty">{t(emptyLabel)}</p>;
  }
  return (
    <ol className="event-feed" data-compact={compact ? "true" : undefined}>
      {events.map((event) => (
        <li key={event.id} className="event-feed__item">
          <span className="event-feed__dot" aria-hidden="true" />
          <div className="event-feed__body">
            <p className="mono event-feed__type">{event.eventType}</p>
            <p className="event-feed__meta">
              <time dateTime={event.occurredAt} title={event.occurredAt}>
                {formatTimestamp(event.occurredAt)}
              </time>
              {event.sessionId !== null ? t("· session event") : t("· world event")}
            </p>
            <p className="mono subtle event-feed__ids">
              {t("seq")} {event.sequence}
              {event.sessionId !== null
                ? t("· session {id}…", { id: event.sessionId.slice(0, 8) })
                : ""}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function StatBlock({
  label,
  value,
  hint,
}: {
  readonly label: string;
  readonly value: string | number;
  readonly hint?: string;
}) {
  return (
    <div className="stat-block">
      <p className="stat-block__value">{value}</p>
      <p className="stat-block__label">{t(label)}</p>
      {hint !== undefined ? <p className="stat-block__hint">{t(hint)}</p> : null}
    </div>
  );
}

export function DetailRow({
  label,
  children,
  mono = false,
}: {
  readonly label: string;
  readonly children: ReactNode;
  readonly mono?: boolean;
}) {
  return (
    <div className="detail-row">
      <dt>{t(label)}</dt>
      <dd className={mono ? "mono" : undefined}>{children}</dd>
    </div>
  );
}

export function LoadingRows({ label = t("Loading records…") }: { readonly label?: string }) {
  return (
    <div className="loading-rows" role="status" aria-live="polite">
      <span className="loading-state__indicator" aria-hidden="true" />
      <span>{t(label)}</span>
    </div>
  );
}

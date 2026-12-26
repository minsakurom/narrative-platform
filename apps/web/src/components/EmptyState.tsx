import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export interface EmptyStateProps {
  readonly title: string;
  readonly description: string;
  readonly icon?: IconName;
  readonly action?: ReactNode;
  readonly secondaryAction?: ReactNode;
  readonly className?: string;
  readonly compact?: boolean;
}

export function EmptyState({
  title,
  description,
  icon = "layers",
  action,
  secondaryAction,
  className,
  compact = false,
}: EmptyStateProps) {
  const classes = ["empty-state", className].filter(Boolean).join(" ");
  return (
    <section className={classes} data-compact={compact ? "true" : undefined} aria-label={title}>
      <span className="empty-state__icon" aria-hidden="true">
        <Icon name={icon} size={22} />
      </span>
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__description">{description}</p>
      {action !== undefined || secondaryAction !== undefined ? (
        <div className="empty-state__actions">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </section>
  );
}

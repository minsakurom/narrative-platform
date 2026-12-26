import type { ButtonHTMLAttributes, Ref } from "react";
import { Icon, type IconName } from "./Icon";
import { Tooltip } from "./Tooltip";
import { t } from "../i18n";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  readonly label: string;
  readonly icon: IconName;
  readonly variant?: "ghost" | "secondary" | "primary";
  readonly size?: "sm" | "md";
  readonly active?: boolean;
  readonly loading?: boolean;
  readonly tooltip?: boolean;
  readonly tooltipSide?: "top" | "bottom" | "left" | "right";
  readonly buttonRef?: Ref<HTMLButtonElement>;
}

export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "md",
  active,
  loading = false,
  tooltip = true,
  tooltipSide = "bottom",
  buttonRef,
  className,
  disabled,
  type = "button",
  ...rest
}: IconButtonProps) {
  const classes = ["icon-btn", className].filter(Boolean).join(" ");
  const button = (
    <button
      {...rest}
      ref={buttonRef}
      type={type}
      className={classes}
      data-variant={variant}
      data-size={size}
      data-active={active === undefined ? undefined : active ? "true" : "false"}
      data-loading={loading ? "true" : undefined}
      disabled={disabled || loading}
      aria-label={t(label)}
      aria-busy={loading || undefined}
      aria-pressed={active === undefined ? undefined : active}
    >
      {loading ? (
        <span className="btn__spinner" aria-hidden="true" />
      ) : (
        <Icon name={icon} size={size === "sm" ? 15 : 18} />
      )}
    </button>
  );

  return tooltip ? (
    <Tooltip label={t(label)} side={tooltipSide}>
      {button}
    </Tooltip>
  ) : (
    button
  );
}

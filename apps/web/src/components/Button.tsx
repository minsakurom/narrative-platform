import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "quiet";

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  readonly variant?: ButtonVariant;
  readonly size?: "sm" | "md";
  readonly loading?: boolean;
  readonly icon?: IconName;
  readonly iconAfter?: IconName;
  readonly fullWidth?: boolean;
  readonly children?: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  iconAfter,
  fullWidth = false,
  className,
  disabled,
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  const classes = ["btn", className].filter(Boolean).join(" ");
  return (
    <button
      {...rest}
      type={type}
      className={classes}
      data-variant={variant}
      data-size={size}
      data-full-width={fullWidth ? "true" : undefined}
      data-loading={loading ? "true" : undefined}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <span className="btn__spinner" aria-hidden="true" />
      ) : icon !== undefined ? (
        <Icon name={icon} size={size === "sm" ? 14 : 16} />
      ) : null}
      {children !== undefined && children !== null ? (
        <span className="btn__label">{children}</span>
      ) : null}
      {iconAfter !== undefined && !loading ? (
        <Icon name={iconAfter} size={size === "sm" ? 14 : 16} />
      ) : null}
    </button>
  );
}

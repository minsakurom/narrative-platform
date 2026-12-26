import type { ReactNode } from "react";

export type BadgeTone =
  "neutral" | "bronze" | "sage" | "terracotta" | "success" | "warning" | "error" | "info";

export interface BadgeProps {
  readonly tone?: BadgeTone;
  readonly children: ReactNode;
  readonly className?: string;
  readonly dot?: boolean;
}

export function Badge({ tone = "neutral", children, className, dot = false }: BadgeProps) {
  const classes = ["badge", className].filter(Boolean).join(" ");
  return (
    <span className={classes} data-tone={tone}>
      {dot ? <span className="badge__dot" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

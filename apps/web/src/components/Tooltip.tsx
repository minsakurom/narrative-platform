import type { ReactNode } from "react";
import { t } from "../i18n";

export interface TooltipProps {
  readonly label: string;
  readonly children: ReactNode;
  readonly side?: "top" | "bottom" | "left" | "right";
}

/**
 * Supplemental tooltip for icon-only or ambiguous controls. The wrapped control
 * must still carry its own accessible name (e.g. IconButton `label`).
 */
export function Tooltip({ label, children, side = "bottom" }: TooltipProps) {
  return (
    <span className="tooltip" data-side={side}>
      <span className="tooltip__trigger">{children}</span>
      <span role="tooltip" className="tooltip__bubble">
        {t(label)}
      </span>
    </span>
  );
}

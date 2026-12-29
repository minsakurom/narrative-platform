import type { ReactNode } from "react";

export type IconName =
  | "home"
  | "studio"
  | "observatory"
  | "archive"
  | "settings"
  | "search"
  | "close"
  | "inspector"
  | "activity"
  | "menu"
  | "chevronDown"
  | "chevronRight"
  | "plus"
  | "refresh"
  | "check"
  | "alert"
  | "info"
  | "world"
  | "story"
  | "character"
  | "conversation"
  | "location"
  | "relationship"
  | "timeline"
  | "event"
  | "session"
  | "library"
  | "versions"
  | "appearance"
  | "density"
  | "navigation"
  | "workspace"
  | "accessibility"
  | "reference"
  | "provider"
  | "layers"
  | "arrowRight"
  | "arrowLeft"
  | "copy"
  | "filter"
  | "external"
  | "edit";

const PATHS: Readonly<Record<IconName, ReactNode>> = {
  home: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9h13v-9" />
      <path d="M9.5 19v-5h5v5" />
    </>
  ),
  studio: (
    <>
      <path d="M4 19V5h16v14z" />
      <path d="M4 9h16" />
      <path d="M9 9v10" />
    </>
  ),
  observatory: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
      <path d="m5.6 5.6 2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </>
  ),
  archive: (
    <>
      <path d="M4 7h16v13H4z" />
      <path d="M3 4h18v3H3z" />
      <path d="M9 11h6" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15.2 15.2 4.3 4.3" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12M18 6 6 18" />
    </>
  ),
  inspector: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M15 4v16" />
      <path d="M6.5 8h5M6.5 12h4M6.5 16h3" />
    </>
  ),
  activity: (
    <>
      <path d="M3 12h4l2.4-6 4.2 12 2.4-6h5" />
    </>
  ),
  menu: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </>
  ),
  chevronDown: (
    <>
      <path d="m6 9 6 6 6-6" />
    </>
  ),
  chevronRight: (
    <>
      <path d="m9 6 6 6-6 6" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 7v5h-5" />
      <path d="M4 17v-5h5" />
      <path d="M6.1 8.4A7 7 0 0 1 18.8 12M17.9 15.6A7 7 0 0 1 5.2 12" />
    </>
  ),
  check: (
    <>
      <path d="m5 12.5 4.2 4.2L19 7" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 3.5 19h17z" />
      <path d="M12 9v5M12 16.5v.3" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.6v.3" />
    </>
  ),
  world: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 12h17M12 3c2.6 2.5 4 5.5 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.5-4-9s1.4-6.5 4-9Z" />
    </>
  ),
  story: (
    <>
      <path d="M5 4h11l3 3v13H5z" />
      <path d="M16 4v3h3" />
      <path d="M8 11h8M8 14.5h8M8 18h5" />
    </>
  ),
  character: (
    <>
      <circle cx="12" cy="8" r="3.3" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  conversation: (
    <>
      <path d="M4 5h16v11H9l-5 4z" />
      <path d="M8 9.5h8M8 12.5h5" />
    </>
  ),
  location: (
    <>
      <path d="M12 21s6.5-6.1 6.5-11a6.5 6.5 0 1 0-13 0C5.5 14.9 12 21 12 21Z" />
      <circle cx="12" cy="10" r="2.2" />
    </>
  ),
  relationship: (
    <>
      <circle cx="6" cy="7" r="2.2" />
      <circle cx="18" cy="17" r="2.2" />
      <path d="M7.9 8.4 16.1 15.6" />
      <circle cx="18" cy="7" r="2.2" />
      <path d="M7.9 8.4 15.9 7" />
    </>
  ),
  timeline: (
    <>
      <path d="M5 5v14" />
      <circle cx="5" cy="8" r="1.4" />
      <circle cx="5" cy="16" r="1.4" />
      <path d="M9 8h10M9 16h7" />
    </>
  ),
  event: (
    <>
      <path d="M6 3.5h12v17H6z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  session: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="m10 8.5 5 3.5-5 3.5z" />
    </>
  ),
  library: (
    <>
      <path d="M4 5h4v14H4zM10 5h4v14h-4zM16 5h4v14h-4z" />
    </>
  ),
  versions: (
    <>
      <path d="M7 4h12v14H7z" />
      <path d="M4 7v13h12" />
      <path d="M10.5 8.5h5M10.5 12h5M10.5 15.5h3" />
    </>
  ),
  appearance: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17z" fill="currentColor" stroke="none" />
    </>
  ),
  density: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <path d="M4 9.2h16M4 15.2h16" opacity="0.45" />
    </>
  ),
  navigation: (
    <>
      <path d="M4 5h6v14H4zM12 5h8v4h-8zM12 11h8v8h-8z" />
    </>
  ),
  workspace: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1" />
      <path d="M3.5 9h17M9 9v10.5" />
    </>
  ),
  accessibility: (
    <>
      <circle cx="12" cy="5" r="1.7" />
      <path d="M5.5 9h13M12 9v5M8.5 20l3.5-6 3.5 6" />
    </>
  ),
  reference: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="1" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </>
  ),
  provider: (
    <>
      <rect x="5" y="6" width="14" height="12" rx="3" />
      <path d="M9 10.5h.01M15 10.5h.01M9.5 14h5" />
      <path d="M12 3v3M8 21v-3M16 21v-3" />
    </>
  ),
  layers: (
    <>
      <path d="m12 4 8 4-8 4-8-4z" />
      <path d="m4 12 8 4 8-4M4 16l8 4 8-4" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </>
  ),
  arrowLeft: (
    <>
      <path d="M20 12H5M11 6l-6 6 6 6" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="11" height="11" rx="1" />
      <path d="M5 16V5h11" />
    </>
  ),
  filter: (
    <>
      <path d="M4 6h16M7 12h10M10 18h4" />
    </>
  ),
  external: (
    <>
      <path d="M14 5h5v5M19 5l-8 8" />
      <path d="M11 6H5v13h13v-6" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4l11-11-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
};

export interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly className?: string;
  readonly title?: string;
}

export function Icon({ name, size = 18, className, title }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title === undefined ? true : undefined}
      role={title === undefined ? undefined : "img"}
    >
      {title === undefined ? null : <title>{title}</title>}
      {PATHS[name]}
    </svg>
  );
}

export interface BrandMarkProps {
  readonly size?: number;
  readonly className?: string;
}

/**
 * Provisional Convergence Mark. Three structural strokes represent the three
 * shared perspectives (Studio, Observatory, Archive) organized as one index.
 * Replaceable without touching shell or layout code.
 */
export function BrandMark({ size = 28, className }: BrandMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1" y="1" width="30" height="30" rx="3" stroke="currentColor" opacity="0.28" />
      <path d="M8 23V9" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
      <path d="M16 23V12" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
      <path d="M24 23V7" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
      <path d="M8 23 24 7" stroke="currentColor" strokeWidth="1.5" opacity="0.72" />
    </svg>
  );
}

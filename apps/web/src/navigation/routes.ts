import type { IconName } from "../components/Icon";

export const ENVIRONMENTS = [
  "home",
  "studio",
  "characters",
  "observatory",
  "archive",
  "settings",
] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

export type DensityEnvironment = Exclude<Environment, "home" | "settings">;
export const DENSITY_ENVIRONMENTS: readonly DensityEnvironment[] = [
  "studio",
  "characters",
  "observatory",
  "archive",
];

export const LEGACY_ROUTES = ["overview", "system"] as const;
export type LegacyRoute = (typeof LEGACY_ROUTES)[number];

export interface NavSection {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  readonly description: string;
}

export const STUDIO_SECTIONS = [
  {
    id: "worlds",
    label: "Worlds",
    icon: "world",
    description: "World containers for canon, stories and simulation.",
  },
  {
    id: "stories",
    label: "Stories",
    icon: "story",
    description: "Narrative arcs organized inside the selected world.",
  },
  {
    id: "characters",
    label: "Characters",
    icon: "character",
    description: "Actors with personality profiles and current state.",
  },
  {
    id: "locations",
    label: "Locations",
    icon: "location",
    description: "Places and hierarchy inside the selected world.",
  },
  {
    id: "conversations",
    label: "Conversations",
    icon: "conversation",
    description: "Roleplay chat with characters using manual writing or AI-assisted replies.",
  },
  {
    id: "continuities",
    label: "Continuities",
    icon: "relationship",
    description:
      "Narrative branches, genealogy, memory and canon policies, and explicit memory inheritance.",
  },
] as const satisfies readonly NavSection[];

export const CHARACTERS_SECTIONS = [
  {
    id: "catalog",
    label: "Character catalog",
    icon: "character",
    description: "Visual library of characters with portrait, state and direct access to chat.",
  },
  {
    id: "conversations",
    label: "Conversations",
    icon: "conversation",
    description: "All persistent roleplay conversations in the selected world.",
  },
] as const satisfies readonly NavSection[];

export const OBSERVATORY_SECTIONS = [
  {
    id: "relationships",
    label: "Relationships",
    icon: "relationship",
    description: "Connection graph and relationship records in the selected world.",
  },
  {
    id: "timeline",
    label: "Timeline",
    icon: "timeline",
    description: "Recorded events ordered by occurrence time.",
  },
  {
    id: "events",
    label: "Events",
    icon: "event",
    description: "Immutable event records with payloads and sequence numbers.",
  },
  {
    id: "analysis",
    label: "Analysis",
    icon: "layers",
    description: "Descriptive counts derived from the records loaded in this view.",
  },
  {
    id: "simulations",
    label: "Simulations",
    icon: "session",
    description: "Session runtime state and lifecycle operations.",
  },
] as const satisfies readonly NavSection[];

export const ARCHIVE_SECTIONS = [
  {
    id: "library",
    label: "Library",
    icon: "library",
    description: "Complete catalog of universes, worlds, stories and entities.",
  },
  {
    id: "versions",
    label: "Versions",
    icon: "versions",
    description: "Current version numbers for stored records. Revision history is not available.",
  },
  {
    id: "events",
    label: "Event history",
    icon: "event",
    description: "Immutable event log retained by the runtime.",
  },
  {
    id: "sessions",
    label: "Sessions",
    icon: "session",
    description: "Session records, recovery view and interaction controls.",
  },
] as const satisfies readonly NavSection[];

export const SETTINGS_SECTIONS = [
  {
    id: "appearance",
    label: "Appearance",
    icon: "appearance",
    description: "Typography size and approved palette.",
  },
  {
    id: "density",
    label: "Density",
    icon: "density",
    description: "Per-environment density for Studio, Characters, Observatory and Archive.",
  },
  {
    id: "ai",
    label: "AI providers",
    icon: "provider",
    description: "Configure, discover models and test the active AI provider.",
  },
  {
    id: "navigation",
    label: "Navigation",
    icon: "navigation",
    description: "Global navigation rail style.",
  },
  {
    id: "workspace",
    label: "Workspace",
    icon: "workspace",
    description: "Context behavior and stored preferences.",
  },
  {
    id: "accessibility",
    label: "Accessibility",
    icon: "accessibility",
    description: "Motion and focus visibility.",
  },
  {
    id: "reference",
    label: "Component reference",
    icon: "reference",
    description: "Live reference of the implemented VIS-001 components.",
  },
] as const satisfies readonly NavSection[];

const SECTIONS_BY_ENVIRONMENT: Readonly<
  Record<Exclude<Environment, "home">, readonly NavSection[]>
> = {
  studio: STUDIO_SECTIONS,
  characters: CHARACTERS_SECTIONS,
  observatory: OBSERVATORY_SECTIONS,
  archive: ARCHIVE_SECTIONS,
  settings: SETTINGS_SECTIONS,
};

export function sectionsFor(environment: Exclude<Environment, "home">): readonly NavSection[] {
  return SECTIONS_BY_ENVIRONMENT[environment];
}

export interface EnvironmentDefinition {
  readonly id: Environment;
  readonly label: string;
  readonly icon: IconName;
  readonly purpose: string;
}

export const ENVIRONMENT_DEFINITIONS: readonly EnvironmentDefinition[] = [
  {
    id: "home",
    label: "Home",
    icon: "home",
    purpose: "Orientation, recent workspaces and entry points into each environment.",
  },
  {
    id: "studio",
    label: "Studio",
    icon: "studio",
    purpose: "Create and construct worlds, stories, characters and locations.",
  },
  {
    id: "characters",
    label: "Characters",
    icon: "character",
    purpose: "Browse the visual character catalog and open a roleplay conversation directly.",
  },
  {
    id: "observatory",
    label: "Observatory",
    icon: "observatory",
    purpose: "Inspect the interactive relationship graph, timeline, events and analysis.",
  },
  {
    id: "archive",
    label: "Archive",
    icon: "archive",
    purpose: "Consult the library, current versions, event history and sessions.",
  },
  {
    id: "settings",
    label: "Settings",
    icon: "settings",
    purpose: "Functional appearance, density, AI providers, navigation and accessibility options.",
  },
];

export type AppRoute =
  | { readonly kind: "home" }
  | {
      readonly kind: "environment";
      readonly environment: Exclude<Environment, "home">;
      readonly section: string;
    }
  | { readonly kind: "legacy"; readonly route: LegacyRoute };

export function defaultSection(environment: Exclude<Environment, "home">): string {
  const sections = sectionsFor(environment);
  return sections[0]?.id ?? "";
}

export function isSection(environment: Exclude<Environment, "home">, section: string): boolean {
  return sectionsFor(environment).some((item) => item.id === section);
}

/** Parses a location hash into a typed route. Unknown hashes fall back to Home. */
export function parseRoute(hash: string): AppRoute {
  const raw = hash.replace(/^#\/?/, "").trim();
  if (raw.length === 0) return { kind: "home" };
  const [head, tail] = raw.split("/");
  if (head === "home") return { kind: "home" };
  if (head === "overview" || head === "system") {
    return { kind: "legacy", route: head };
  }
  if (
    head === "studio" ||
    head === "characters" ||
    head === "observatory" ||
    head === "archive" ||
    head === "settings"
  ) {
    const environment = head;
    const section =
      tail !== undefined && isSection(environment, tail) ? tail : defaultSection(environment);
    return { kind: "environment", environment, section };
  }
  return { kind: "home" };
}

/** Builds the canonical hash for a route. Home uses `#/home` for explicit navigation. */
export function routeToHash(route: AppRoute): string {
  if (route.kind === "home") return "#/home";
  if (route.kind === "legacy") return `#/${route.route}`;
  return `#/${route.environment}/${route.section}`;
}

export function environmentHash(
  environment: Exclude<Environment, "home">,
  section: string,
): string {
  const resolved = isSection(environment, section) ? section : defaultSection(environment);
  return `#/${environment}/${resolved}`;
}

export function legacyHash(route: LegacyRoute): string {
  return `#/${route}`;
}

export function activeEnvironment(route: AppRoute): Environment {
  if (route.kind === "environment") return route.environment;
  return "home";
}

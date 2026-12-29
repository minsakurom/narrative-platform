import {
  APP_PALETTES,
  DENSITIES,
  DENSITY_LABELS,
  LANGUAGES,
  LANGUAGE_LABELS,
  PALETTE,
  PALETTE_PRESETS,
  PALETTE_ROLES,
  type AppPalette,
} from "../design/tokens";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { useToast } from "../components/Toast";
import { DENSITY_ENVIRONMENTS, sectionsFor } from "../navigation/routes";
import {
  TEXT_SCALES,
  createDefaultPreferences,
  setDensity,
  type Preferences,
} from "../preferences/preferences";
import { useApp } from "../state/app-context";
import { AiProvidersSection } from "./AiProvidersSection";
import { ComponentReference } from "./ComponentReference";
import { PageHeader } from "./shared";
import { t } from "../i18n";

interface ChoiceOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly description: string;
}

function ChoiceGroup<T extends string>({
  legend,
  hint,
  value,
  options,
  onChange,
  testIdPrefix,
}: {
  readonly legend: string;
  readonly hint?: string;
  readonly value: T;
  readonly options: readonly ChoiceOption<T>[];
  readonly onChange: (value: T) => void;
  readonly testIdPrefix: string;
}) {
  return (
    <fieldset className="choice-group">
      <legend className="choice-group__legend">{legend}</legend>
      {hint !== undefined ? <p className="choice-group__hint">{hint}</p> : null}
      <div className="choice-grid">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              className="choice-card"
              aria-pressed={selected}
              data-active={selected ? "true" : undefined}
              data-testid={`${testIdPrefix}-${option.value}`}
              onClick={() => onChange(option.value)}
            >
              <span className="choice-card__label">{option.label}</span>
              <span className="choice-card__description">{option.description}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const DENSITY_DESCRIPTIONS: Readonly<Record<(typeof DENSITIES)[number], string>> = {
  compact: "Tighter rows and controls for scanning long lists and dense records.",
  balanced: "Default rhythm: comfortable reading without wasting vertical space.",
  spacious: "Larger controls and more whitespace for deliberate review sessions.",
};

function PaletteChoiceGroup({
  value,
  onChange,
}: {
  readonly value: AppPalette;
  readonly onChange: (palette: AppPalette) => void;
}) {
  return (
    <fieldset className="choice-group">
      <legend className="choice-group__legend">{t("Interface palette")}</legend>
      <p className="choice-group__hint">
        {t(
          "Obsidian is the default VIS-001 palette. Alternate presets restyle the same semantic tokens; they never change stored records or eliminate contrast requirements.",
        )}
      </p>
      <div className="choice-grid">
        {APP_PALETTES.map((id) => {
          const preset = PALETTE_PRESETS.find((item) => item.id === id);
          if (preset === undefined) return null;
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              className="choice-card palette-choice"
              aria-pressed={selected}
              data-active={selected ? "true" : undefined}
              data-testid={`palette-${id}`}
              onClick={() => onChange(id)}
            >
              <span className="palette-choice__swatches" aria-hidden="true">
                {preset.swatches.map((color) => (
                  <span
                    key={color}
                    className="palette-choice__swatch"
                    style={{ background: color }}
                  />
                ))}
              </span>
              <span className="choice-card__label">{preset.label}</span>
              <span className="choice-card__description">{t(preset.description)}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SettingsView({ section }: { readonly section: string }) {
  const app = useApp();
  const toast = useToast();
  const { preferences, updatePreferences } = app;

  function patch(partial: Partial<Preferences>): void {
    updatePreferences({ ...preferences, ...partial });
  }

  return (
    <div className="page-scroll" data-testid="settings-view">
      <main id="main-content" className="page settings-page" tabIndex={-1}>
        {section === "density" ? (
          <>
            <PageHeader
              eyebrow={t("Settings · Workspace")}
              title={t("Density")}
              description={t(
                "Density is configured per working environment rather than forced globally. Each environment keeps its own spacing, control height and table rhythm.",
              )}
            />
            <div className="settings-stack">
              {DENSITY_ENVIRONMENTS.map((environment) => (
                <section
                  key={environment}
                  className="settings-card"
                  aria-label={t("{environment} density", { environment: t(environment) })}
                >
                  <div className="settings-card__head">
                    <div>
                      <p className="eyebrow">{t(environment)}</p>
                      <h2 className="settings-card__title">
                        {environment === "studio"
                          ? t("Studio density")
                          : environment === "characters"
                            ? t("Characters density")
                            : environment === "observatory"
                              ? t("Observatory density")
                              : t("Archive density")}
                      </h2>
                    </div>
                    <Badge tone="bronze">
                      {t(DENSITY_LABELS[preferences.density[environment]])}
                    </Badge>
                  </div>
                  <p className="muted">
                    {environment === "studio"
                      ? t(
                          "Applied to world, story, character and location lists and their dialogs.",
                        )
                      : environment === "characters"
                        ? t(
                            "Applied to the character catalog, portrait cards and roleplay chat panes.",
                          )
                        : environment === "observatory"
                          ? t("Applied to the relationship table, timeline, events and analysis.")
                          : t(
                              "Applied to the catalog tabs, version catalog, event history and sessions.",
                            )}
                  </p>
                  <ChoiceGroup
                    legend={t("{environment} density options", { environment: t(environment) })}
                    value={preferences.density[environment]}
                    testIdPrefix={`density-${environment}`}
                    onChange={(density) =>
                      updatePreferences(setDensity(preferences, environment, density))
                    }
                    options={DENSITIES.map((density) => ({
                      value: density,
                      label: t(DENSITY_LABELS[density]),
                      description: t(DENSITY_DESCRIPTIONS[density]),
                    }))}
                  />
                  <div
                    className="density-preview"
                    data-density={preferences.density[environment]}
                    aria-hidden="true"
                  >
                    <div className="density-preview__row">
                      <span className="density-preview__title editorial">
                        {t("Preview record")}
                      </span>
                      <span className="mono subtle">v1</span>
                    </div>
                    <div className="density-preview__row density-preview__row--muted">
                      <span>{t("Secondary row in the same environment tokens")}</span>
                      <span className="mono">{t("seq 12")}</span>
                    </div>
                  </div>
                </section>
              ))}
            </div>
          </>
        ) : section === "navigation" ? (
          <>
            <PageHeader
              eyebrow={t("Settings · Workspace")}
              title={t("Navigation")}
              description={t(
                "The shared shell keeps global navigation, contextual section navigation and the workspace world selector consistent across environments.",
              )}
            />
            <div className="settings-card">
              <ChoiceGroup
                legend={t("Global rail style")}
                hint={t(
                  "Adaptive is the default full rail with labels. Compact narrows the rail and keeps labels visible at smaller size. Below 900px the rail becomes a bottom bar regardless of this setting.",
                )}
                value={preferences.navigation.style}
                testIdPrefix="nav-style"
                onChange={(style) => patch({ navigation: { style } })}
                options={[
                  {
                    value: "adaptive",
                    label: t("Adaptive"),
                    description: t("Full-width rail with icons, labels and foundation links."),
                  },
                  {
                    value: "compact",
                    label: t("Compact"),
                    description: t("Narrower rail for more horizontal content space."),
                  },
                ]}
              />
              <p className="muted settings-note">
                {t(
                  "Contextual navigation changes with the active environment and all sections are real routes. Switching environments preserves the selected world and each environment remembers its last visited section; it never triggers narrative operations.",
                )}
              </p>
            </div>
          </>
        ) : section === "workspace" ? (
          <>
            <PageHeader
              eyebrow={t("Settings · Workspace")}
              title={t("Workspace")}
              description={t(
                "Workspace context is limited to what is useful: the selected world, last section per environment and optional restore-on-launch behavior.",
              )}
            />
            <div className="settings-stack">
              <section className="settings-card" aria-label={t("Workspace context")}>
                <div className="settings-card__head">
                  <div>
                    <p className="eyebrow">{t("Active context")}</p>
                    <h2 className="settings-card__title">{t("Selected world")}</h2>
                  </div>
                  <Badge tone={app.selectedWorld !== null ? "bronze" : "neutral"} dot>
                    {app.selectedWorld !== null ? t("Selected") : t("None")}
                  </Badge>
                </div>
                <p className="muted">
                  {app.selectedWorld !== null
                    ? `${app.selectedWorld.name} · ${t("canon v")}${app.selectedWorld.canonVersion} · ${t("record v")}${app.selectedWorld.version}`
                    : t(
                        "No world is selected. Studio and Observatory sections ask for a world; Archive works across all worlds.",
                      )}
                </p>
                <div className="actions-row">
                  <label className="world-select world-select--settings">
                    <span className="world-select__label">{t("World")}</span>
                    <select
                      className="world-select__control"
                      aria-label={t("Workspace world setting")}
                      value={app.selectedWorld !== null ? app.selectedWorld.id : ""}
                      onChange={(event) =>
                        app.selectWorld(event.target.value.length > 0 ? event.target.value : null)
                      }
                      disabled={
                        app.workspace.state.status !== "success" ||
                        app.workspace.state.data.worlds.items.length === 0
                      }
                    >
                      <option value="">{t("No world selected")}</option>
                      {app.workspace.state.status === "success"
                        ? app.workspace.state.data.worlds.items.map((world) => (
                            <option key={world.id} value={world.id}>
                              {world.name}
                            </option>
                          ))
                        : null}
                    </select>
                  </label>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      app.selectWorld(null);
                      toast.notify({ tone: "info", title: t("World context cleared") });
                    }}
                    disabled={app.selectedWorldId === null}
                  >
                    {t("Clear world context")}
                  </Button>
                </div>
                <dl className="detail-list detail-list--settings">
                  <div className="detail-row">
                    <dt>{t("Last environment")}</dt>
                    <dd className="mono">
                      {app.context.lastEnvironment !== null
                        ? t(app.context.lastEnvironment)
                        : t("None yet")}
                    </dd>
                  </div>
                  <div className="detail-row">
                    <dt>{t("Last sections")}</dt>
                    <dd className="mono">
                      {Object.keys(app.context.lastSections).length > 0
                        ? Object.entries(app.context.lastSections)
                            .map(([environment, value]) => {
                              const sectionLabel =
                                sectionsFor(environment as Parameters<typeof sectionsFor>[0]).find(
                                  (item) => item.id === value,
                                )?.label ?? value;
                              return `${t(environment)}/${t(sectionLabel)}`;
                            })
                            .join(" · ")
                        : t("None yet")}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="settings-card" aria-label={t("Workspace preferences")}>
                <h2 className="settings-card__title">{t("Behavior")}</h2>
                <label className="toggle-field">
                  <input
                    type="checkbox"
                    checked={preferences.workspace.restoreLastEnvironment}
                    onChange={(event) =>
                      patch({
                        workspace: { restoreLastEnvironment: event.target.checked },
                      })
                    }
                  />
                  <span>
                    <span className="toggle-field__label">
                      {t("Restore last environment on launch")}
                    </span>
                    <span className="toggle-field__hint">
                      {t(
                        "When the application opens without a route, return to the last visited environment and section instead of Home. Default is off so Home remains the deliberate entry experience.",
                      )}
                    </span>
                  </span>
                </label>
                <div className="actions-row">
                  <Button
                    variant="secondary"
                    icon="refresh"
                    onClick={() => {
                      updatePreferences(createDefaultPreferences());
                      app.selectWorld(null);
                      toast.notify({
                        tone: "success",
                        title: t("Preferences reset"),
                        description: t(
                          "Appearance, density, navigation and accessibility are back to defaults.",
                        ),
                      });
                    }}
                  >
                    {t("Reset preferences to defaults")}
                  </Button>
                </div>
                <p className="muted settings-note">
                  {t(
                    "Preferences are stored in this browser's localStorage. Nothing is sent to the backend, and clearing browser storage restores defaults.",
                  )}
                </p>
              </section>
            </div>
          </>
        ) : section === "accessibility" ? (
          <>
            <PageHeader
              eyebrow={t("Settings · Workspace")}
              title={t("Accessibility")}
              description={t(
                "Accessibility preferences apply immediately and persist locally. The operating-system reduced-motion preference is always respected.",
              )}
            />
            <div className="settings-card">
              <ChoiceGroup
                legend={t("Motion")}
                hint={t(
                  "Reduced disables transitions and animations, including panel and toast entrances. The CSS prefers-reduced-motion media query independently enforces the same behavior.",
                )}
                value={preferences.accessibility.motion}
                testIdPrefix="motion"
                onChange={(motion) =>
                  patch({ accessibility: { ...preferences.accessibility, motion } })
                }
                options={[
                  {
                    value: "system",
                    label: t("Follow system"),
                    description: t(
                      "Short functional transitions are allowed unless the OS requests reduced motion.",
                    ),
                  },
                  {
                    value: "reduced",
                    label: t("Reduced motion"),
                    description: t("Transitions and animations are suppressed in the application."),
                  },
                ]}
              />
              <label className="toggle-field">
                <input
                  type="checkbox"
                  checked={preferences.accessibility.strongFocus}
                  onChange={(event) =>
                    patch({
                      accessibility: {
                        ...preferences.accessibility,
                        strongFocus: event.target.checked,
                      },
                    })
                  }
                />
                <span>
                  <span className="toggle-field__label">{t("Stronger focus indicator")}</span>
                  <span className="toggle-field__hint">
                    {t(
                      "Widens the visible focus outline and adds a high-contrast halo on every interactive element. Focus outlines are always shown for keyboard navigation.",
                    )}
                  </span>
                </span>
              </label>
              <p className="muted settings-note">
                {t(
                  "Keyboard support: skip link to main content, native links and buttons, roving tab focus in tabs, arrow navigation in menus, Escape to close dialogs, menus and environment panels, and focus trapping inside dialogs.",
                )}
              </p>
            </div>
          </>
        ) : section === "ai" ? (
          <AiProvidersSection />
        ) : section === "reference" ? (
          <ComponentReference />
        ) : (
          <>
            <PageHeader
              eyebrow={t("Settings · Workspace")}
              title={t("Appearance")}
              description={t(
                "The approved dark violet palette and typography system. Appearance options are functional and apply immediately.",
              )}
            />
            <div className="settings-stack">
              <section className="settings-card" aria-label={t("Typography size")}>
                <h2 className="settings-card__title">{t("Interface text size")}</h2>
                <ChoiceGroup
                  legend={t("Text size")}
                  value={preferences.appearance.textScale}
                  testIdPrefix="text-scale"
                  onChange={(textScale) =>
                    patch({ appearance: { ...preferences.appearance, textScale } })
                  }
                  options={TEXT_SCALES.map((value) => ({
                    value,
                    label: value === "standard" ? t("Standard") : t("Large"),
                    description:
                      value === "standard"
                        ? t("Base sizes for the approved density tokens.")
                        : t("Increases body and label sizes while preserving layout density."),
                  }))}
                />
              </section>

              <section className="settings-card" aria-label={t("Interface palette")}>
                <h2 className="settings-card__title">{t("Interface palette")}</h2>
                <PaletteChoiceGroup
                  value={preferences.appearance.palette}
                  onChange={(palette) =>
                    patch({ appearance: { ...preferences.appearance, palette } })
                  }
                />
              </section>

              <section className="settings-card" aria-label={t("Interface language")}>
                <h2 className="settings-card__title">{t("Interface language")}</h2>
                <ChoiceGroup
                  legend={t("Language")}
                  hint={t(
                    "Changes every interface label, route, dialog, status and toast immediately. The choice persists in this browser with the other preferences.",
                  )}
                  value={preferences.appearance.language}
                  testIdPrefix="language"
                  onChange={(language) =>
                    patch({ appearance: { ...preferences.appearance, language } })
                  }
                  options={LANGUAGES.map((language) => ({
                    value: language,
                    label: t(LANGUAGE_LABELS[language]),
                    description:
                      language === "en"
                        ? t("English interface. Spanish is the default language.")
                        : t(
                            "Complete Spanish interface (default), including routes, dialogs and notices.",
                          ),
                  }))}
                />
              </section>

              <section className="settings-card" aria-label={t("Approved palette")}>
                <h2 className="settings-card__title">{t("Approved palette")}</h2>
                <p className="muted">
                  {t(
                    "Obsidian is the live default theme; the raw values below document the foundation palette. Alternate presets restyle semantic tokens while keeping this reference unchanged.",
                  )}
                </p>
                <ul className="palette-grid">
                  {PALETTE_ROLES.map((entry) => (
                    <li key={entry.name} className="palette-swatch">
                      <span
                        className="palette-swatch__chip"
                        style={{ background: PALETTE[entry.name] }}
                        aria-hidden="true"
                      />
                      <span className="palette-swatch__name">{entry.name}</span>
                      <span className="palette-swatch__hex mono">{PALETTE[entry.name]}</span>
                      <span className="palette-swatch__role">{t(entry.role)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="settings-card" aria-label={t("Typography specimens")}>
                <h2 className="settings-card__title">{t("Typography")}</h2>
                <div className="type-specimens">
                  <div className="type-specimen">
                    <p className="eyebrow">{t("Interface · Manrope")}</p>
                    <p className="type-specimen__interface">
                      {t(
                        "Navigation, controls and structure. Words stay out of the way of the work.",
                      )}
                    </p>
                    <p className="subtle mono type-specimen__stack">
                      {t("Manrope → Segoe UI → Helvetica Neue → system-ui")}
                    </p>
                  </div>
                  <div className="type-specimen">
                    <p className="eyebrow">{t("Editorial · Literata")}</p>
                    <p className="type-specimen__editorial editorial">
                      {t("Every world carries its own memory, waiting to be read closely.")}
                    </p>
                    <p className="subtle mono type-specimen__stack">
                      {t("Literata → Iowan Old Style → Palatino Linotype → Georgia")}
                    </p>
                  </div>
                  <div className="type-specimen">
                    <p className="eyebrow">{t("Technical · IBM Plex Mono")}</p>
                    <p className="type-specimen__mono mono">
                      {t("seq 0042 · eventType world.updated · v12 · 8f2c41ad")}
                    </p>
                    <p className="subtle mono type-specimen__stack">
                      {t("IBM Plex Mono → Cascadia Code → SFMono-Regular → Consolas")}
                    </p>
                  </div>
                </div>
                <p className="muted settings-note">
                  {t(
                    "All three families are licensed under the SIL Open Font License. Font binaries are not bundled in this build; the interface uses the local fallback stacks above and never blocks rendering on a remote font request.",
                  )}
                </p>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

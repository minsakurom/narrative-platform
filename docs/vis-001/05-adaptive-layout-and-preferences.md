# VIS-001 — Adaptive Layout, Density and Preferences

## Layout strategy

The shell and environment layouts use CSS Grid and Flexbox with `minmax(0, 1fr)` tracks, wrapping toolbars and `overflow-x: hidden` containment so content adapts without page-level horizontal scrolling. Tables scroll within their own containers when needed.

### Breakpoints (`apps/web/src/styles/shell.css`)

| Width                   | Behavior                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `>= 1440px`             | Inspector and activity panels dock beside `.env-main` as grid columns (`position: static`).                                       |
| `<= 1439px`             | Panels become overlay drawers (`position: absolute`) positioned inside the viewport; main content keeps full width.               |
| `<= 899px`              | Global navigation becomes a fixed bottom bar (`position: fixed`, row layout, bottom inset); the app body receives bottom padding. |
| `<= 620px`              | Narrow-screen spacing and stack adjustments; topbar/contextual navigation compact.                                                |
| `<= 700px` / `<= 420px` | Additional header and control refinements (topbar eyebrow hidden at very narrow widths).                                          |

### Container queries

`components.css` marks `.reference-block` and `.settings-card` as inline-size containers (`container-name: vis-panel`). At container width `<= 520px`, reference grids and palette grids collapse to a single/fewer column layout and row gaps tighten. This adapts to the space a panel actually has, independent of the viewport.

### Desktop / intermediate / narrow / very narrow

Verified in `e2e/vis-001-g-responsive.spec.ts` at `1440×900`, `1100×800`, `820×900`, `620×800` and `390×844` across Home, Studio Worlds, Observatory Relationships, Archive Library, Settings Appearance and Settings Reference:

- No horizontal document overflow at any width.
- Global navigation is a non-fixed side rail at `>= 900px` and a fixed bottom bar containing all five links below `900px`, staying inside the viewport.
- Contextual navigation remains reachable at every width.
- The inspector docks at `1440px` and becomes an in-viewport overlay drawer below `1440px`; panel state survives reload; Escape closes the panel; the activity drawer behaves the same way.

## Density

Density is chosen per environment in Settings → Density and applied through `data-density` on `.env-layout` (and its token scope in `tokens.css`):

- Studio: `compact | balanced | spacious`
- Observatory: `compact | balanced | spacious`
- Archive: `compact | balanced | spacious`

Default is `balanced` for all three. Settings E2E sets Studio to compact (`--control-height: 30px`), Observatory to spacious (`--control-height: 42px`) and Archive to compact, and verifies the computed values are independent.

## Preferences and context storage

| Key                               | Contents                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `narrative.vis001.preferences.v1` | `density` per environment, `appearance.textScale` (`standard                                                              | large`), `navigation.style` (`adaptive | compact`), `workspace.restoreLastEnvironment`, `accessibility.motion` (`system | reduced`), `accessibility.strongFocus`. |
| `narrative.vis001.context.v1`     | `worldId`, `lastEnvironment`, `lastSections` per environment, `panels` (`inspector`, `activity`) per density environment. |

Only useful layout/context preferences are stored — no narrative content or secrets.

### Persistence rules (`apps/web/src/preferences/preferences.ts`)

- Stored preferences are validated field by field; invalid, partial, malformed or foreign data falls back to defaults per field. Storage access is wrapped in `try/catch` (private browsing / quota errors fall back to defaults).
- Defaults: balanced density, standard text scale, adaptive navigation, no last-environment restore, system motion, standard focus.
- `startupHash` restores the last environment only when the `restoreLastEnvironment` preference is enabled and the launch URL has no explicit hash. Settings restores to `#/settings/appearance`; other environments restore to their last visited valid section (falling back to the environment default section). Any explicit hash is always respected.
- The topbar workspace selector and environmental links never issue narrative mutations; context changes only update `navigation.vis001.context.v1`.

### Controls in Settings

- **Appearance**: palette display, typography with explicit note that font binaries are not bundled, text scale (`standard` / `large`) toggled via `data-text-scale`.
- **Density**: three segmented choices per environment, reflected in `data-density` and computed density tokens.
- **Navigation**: `adaptive` or `compact` rail (`data-nav`); compact narrows the global rail.
- **Workspace**: world selector, restore-last-environment toggle, clear selected world, reset preferences.
- **Accessibility**: reduced motion (`data-motion="reduced"`), stronger focus indicator (`data-focus="strong"`).

Unit coverage: `tests/preferences.test.ts` (including corrupted storage and startup restore cases). E2E coverage: `vis-001-e-settings-reference.spec.ts` and `vis-001-g-responsive.spec.ts`.

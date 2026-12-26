# VIS-001 — Design Tokens

## Source of truth

- TypeScript constants: `apps/web/src/design/tokens.ts` (palette, roles, densities, navigation styles, motion preferences, font stacks).
- CSS custom properties: `apps/web/src/styles/tokens.css`.
- Contrast helper: `apps/web/src/design/contrast.ts`.

Raw color literals are confined to `tokens.css`. All other stylesheets (`base.css`, `components.css`, `shell.css`, `views.css`) consume semantic custom properties only. This is enforced by `apps/web/tests/design-tokens.test.ts`.

## Approved palette

| Token                | Hex       | Role                                           |
| -------------------- | --------- | ---------------------------------------------- |
| `--color-obsidian`   | `#111210` | Main background and deepest surface            |
| `--color-graphite`   | `#1C1D19` | Primary surfaces, navigation and panels        |
| `--color-ash`        | `#30312B` | Borders, separators and quiet structure        |
| `--color-ivory`      | `#F0EEE6` | Primary text and high-emphasis content         |
| `--color-bronze`     | `#C29A68` | Primary accent, actions and active state       |
| `--color-sage`       | `#899783` | Secondary accent, analytical marks and success |
| `--color-terracotta` | `#B97870` | Alerts, categories and archive emphasis        |

Derived semantic tokens (surface elevation, text hierarchy, border tones, interaction washes, statuses, focus, selection, shadows, motion, radii, z-index, shell metrics) live alongside the palette in `tokens.css`. Components never reference palette tokens directly when a semantic token exists.

## Material and motion rules

- No gradients, glows, particles, glassmorphism, backdrop filters or text shadows (`design-tokens.test.ts` asserts absence of `linear-gradient`, `radial-gradient`, `backdrop-filter`, `text-shadow`).
- Shadows are restrained, low-opacity depth values for drawers, dialogs and popovers.
- Motion uses short durations (`--motion-fast: 120ms`, `--motion-medium: 180ms`, `--motion-slow: 240ms`) with a single easing curve.
- Radii are architectural (`3px` / `5px` / `8px`, pill only for badges).

## Typography

| Role      | Stack                                                                                  |
| --------- | -------------------------------------------------------------------------------------- |
| Interface | `"Manrope", "Segoe UI", "Helvetica Neue", Arial, system-ui, -apple-system, sans-serif` |
| Editorial | `"Literata", "Iowan Old Style", "Palatino Linotype", Georgia, serif`                   |
| Mono      | `"IBM Plex Mono", "Cascadia Code", "SFMono-Regular", Consolas, monospace`              |

The approved families are listed first and resolve locally when installed. No remote font request is made and no font file is bundled in this repository; loading is therefore non-blocking by construction and the local fallbacks provide metrics-safe rendering. The Settings → Appearance screen states this explicitly.

Type scale tokens range from `--font-size-2xs` through `--font-size-display` (`clamp(34px, 4.2vw, 54px)`), with three line-height tokens and two letter-spacing tokens.

## Density tokens

Density is applied per environment via `data-density` on `.env-layout`.

| Token                    | Compact | Balanced (default) | Spacious |
| ------------------------ | ------- | ------------------ | -------- |
| `--density-pad`          | 12px    | 18px               | 24px     |
| `--density-pad-sm`       | 8px     | 12px               | 16px     |
| `--density-gap`          | 10px    | 16px               | 22px     |
| `--density-gap-sm`       | 7px     | 10px               | 14px     |
| `--control-height`       | 30px    | 36px               | 42px     |
| `--control-height-sm`    | 26px    | 30px               | 34px     |
| `--control-padding-x`    | 10px    | 14px               | 18px     |
| `--control-padding-x-sm` | 8px     | 10px               | 12px     |
| `--font-size-body`       | 13px    | 14px               | 15px     |
| `--font-size-small`      | 11px    | 12px               | 13px     |
| `--font-size-label`      | 10px    | 11px               | 12px     |
| `--table-cell-pad-y`     | 6px     | 10px               | 14px     |
| `--table-cell-pad-x`     | 9px     | 12px               | 16px     |
| `--panel-pad`            | 14px    | 20px               | 26px     |
| `--section-gap`          | 18px    | 26px               | 34px     |
| `--card-pad`             | 14px    | 20px               | 26px     |

The default for every density environment is `balanced`.

## Preference-driven variants

- `data-text-scale="large"` increases body/small/label sizes and overrides the density-derived sizes for each density.
- `data-motion="reduced"` sets animation and transition durations to `0.01ms !important` and disables smooth scrolling. The same rules also apply under the OS `prefers-reduced-motion: reduce` media query, independently of the stored preference.
- `data-focus="strong"` widens the focus outline to `3px` with a `3px` offset and adds a soft outer ring.

## Contrast verification

`apps/web/tests/design-tokens.test.ts` computes WCAG contrast with the local `contrastRatio` helper and requires at least `4.5:1` for the declared text, action, status and focus pairs (ivory/muted/subtle text on obsidian and graphite, bronze and sage and terracotta accents, action text on bronze, status colors on graphite, focus color on obsidian). The contrast helper rejects malformed hex values. The test file passes as part of the 51-test web unit suite.

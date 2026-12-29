# PF-004 — Visual Identity and Personalization Changes

Date: 2026-12-26

## 1. VIS-001 visual baseline preserved

- Default palette remains **Obsidian `#111210`**, with the existing approved semantic token architecture, typography stacks, density system, hybrid navigation, shared shell and specialized workspace layouts.
- No generic dashboard replacement or broad visual rewrite was made.
- Raw color literals remain confined to design token definitions; components consume semantic variables/classes.
- Existing responsive shell behavior (side rail, bottom navigation, overlay drawers, container queries) and accessibility behavior (skip link, focus-visible, ARIA tabs/dialogs, reduced motion) were retained.

## 2. Palette presets

Settings → Appearance now exposes four curated palettes with swatches, active state (`aria-pressed`) and persisted selection:

| Preset             | Background | Surface   | Action/Accent |
| ------------------ | ---------- | --------- | ------------- |
| Obsidian (default) | `#111210`  | `#1C1D19` | `#C29A68`     |
| Basalt             | `#101416`  | `#1A2023` | `#C4A878`     |
| Umber              | `#14110E`  | `#201C17` | `#CFA76D`     |
| Tide               | `#0E1415`  | `#162022` | `#C9A877`     |

### Root-alias fix

Semantic variables such as `--color-bg`, `--color-surface`, `--color-text` and `--color-action` are derived on `:root`. Previously setting `data-palette` only on `.app` left root aliases at Obsidian values.

Fix:

- Preset selectors in `apps/web/src/styles/tokens.css` now target both `:root[data-palette="<id>"]` and `[data-palette="<id>"]`.
- `AppShell` sets `document.documentElement.dataset.palette` in addition to the `.app` attribute.
- Regression coverage was added in `apps/web/tests/design-tokens.test.ts`.
- E2E asserts computed rendered `backgroundColor` plus `--color-bg`, `--color-surface`, `--color-action` for every preset, persistence across reload, and restoration of Obsidian values afterward.

## 3. Language selector and complete Spanish UI

- Settings → Appearance includes English and Español choices with active state and persisted preference (`narrative.vis001.preferences.v1`).
- Spanish coverage uses the existing phrase-key table (`apps/web/src/i18n/es.ts`), `t()`/`translate()` with `{var}` interpolation, `I18nProvider`/`useI18n`, and `activeLanguage`.
- `ENGLISH_DISPLAY_OVERRIDES` resolve ambiguous English labels:
  - `Archive` verb vs noun.
  - `Created` timestamp vs session status.
- `sessionStatusLabel()` maps session lifecycle statuses into the active language.
- `html lang` and `.app lang` update to `es`/`en`.
- PF-004 E2E scans 23 routes (Home, all Studio sections, all Observatory sections including analysis/simulations, all Archive sections, all Settings sections, legacy Overview/System) plus edit dialogs for forbidden English chrome, raw placeholders, `undefined` and `[object Object]`; data-bearing regions are excluded from the chrome scan.
- Spanish + palette persistence is checked after reload at desktop and mobile widths.

## 4. Mobile visual and preference parity (source level)

- `apps/mobile/src/theme.ts` defines the same four curated palettes and three density metric sets.
- `apps/mobile/src/i18n.ts` provides English/Spanish translations used by all mobile screens and dialogs, including `character.move` as translated UI text.
- `apps/mobile/App.tsx` applies palette/density/theme values to a shared mobile shell:
  - Bottom navigation below 760px width.
  - Side rail at wide width.
  - World selector bar outside Settings.
  - Settings → Preferences separated from Diagnostics.
- Mobile preferences/context persist through `localStorage` where available, with an in-memory fallback.
- **Verification boundary:** mobile typecheck, lint, 14 unit tests and Android/iOS export build pass, but no emulator/device runtime screenshot or interaction was verified. On native React Native, `localStorage` is not guaranteed, so the in-memory fallback does not ensure cross-restart persistence; a persistent storage adapter remains future work.

## 5. Desktop status

`apps/desktop` remains the legacy Overview/System visual shell. It was not restyled to the VIS-001 palette/workspace system in PF-004. Its typecheck/lint/build pass and the legacy Electron shell was smoke-checked earlier, but cross-platform visual unification for desktop is still pending.

## 6. Accessibility considerations preserved

- Palette controls retain accessible pressed state and visible active styling.
- Language switch updates document language.
- Dialog/section labels are translated but accessible-name queries remain role-based because labels are styled uppercase visually.
- All existing keyboard/focus/reduced-motion E2E tests continue to pass (26/26 total E2E).

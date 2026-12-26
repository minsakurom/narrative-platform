# VIS-001 — Component Library

## Scope

Each required component exists once under `apps/web/src/components/` and is reused by the real application views. The live reference at `#/settings/reference` renders these same components (not copies) inside the Settings shell.

## Required components

| Component      | File               | Notes                                                                                                                                          |
| -------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Button         | `Button.tsx`       | Variants primary/secondary/ghost/danger/quiet, sizes, icon support, loading and disabled states, full-width option.                            |
| IconButton     | `IconButton.tsx`   | Icon-only control with required accessible `label`, active/loading/disabled states; paired with tooltip where useful.                          |
| Tooltip        | `Tooltip.tsx`      | Supplemental hover/focus tooltip with `aria-describedby`; shown on keyboard focus and hidden on blur.                                          |
| Badge          | `Badge.tsx`        | Semantic tones plus optional dot; wraps without truncating essential text.                                                                     |
| Tabs           | `Tabs.tsx`         | WAI-ARIA tablist with roving tabindex, arrow/Home/End keys and disabled tabs.                                                                  |
| SearchField    | `SearchField.tsx`  | Labelled search wrapper (`role="search"`), hint via `aria-describedby`, labelled clear button.                                                 |
| ContextMenu    | `ContextMenu.tsx`  | Menu button + `role="menu"`, arrow navigation, Enter/Space activation, Escape restores focus to trigger.                                       |
| Dialog         | `Dialog.tsx`       | Portal dialog with `role="dialog"`, `aria-modal`, focus trap, Escape to close and focus restoration.                                           |
| Toast          | `Toast.tsx`        | `ToastProvider` + region, success/info/error/warning tones, error/warning use `role="alert"`, dismiss control, bounded stack and auto-dismiss. |
| Breadcrumbs    | `Breadcrumbs.tsx`  | Contextual trail in page headers.                                                                                                              |
| DataTable      | `DataTable.tsx`    | Semantic table, sortable headers, row selection with click/Enter/Space, keyboard focus per row.                                                |
| EmptyState     | `EmptyState.tsx`   | Deliberate zero state with optional actions.                                                                                                   |
| LoadingState   | `LoadingState.tsx` | Busy status for initial load and compact inline refresh states.                                                                                |
| ErrorState     | `ErrorState.tsx`   | Error/warning variants with title, message, details and retry action.                                                                          |
| InspectorPanel | `Panels.tsx`       | Shared inspector panel shell used by Studio, Observatory, Archive and the reference.                                                           |
| ActivityPanel  | `Panels.tsx`       | Shared activity/event panel shell.                                                                                                             |

Supporting pieces: `FormDialog.tsx` (dialog-based create/mutation form that keeps the dialog open on failure), `ErrorPanel.tsx` and `ConnectionBadge.tsx` (legacy-compatible backend failure experience), `Icon.tsx` (inline SVG icon set and brand mark).

## States

Components cover Default, Hover, Focus, Active, Disabled, Loading and Error where the control admits them. Focus is never removed; `base.css` provides a global `:focus-visible` outline using `--focus-ring` and `--focus-offset`, strengthened by `data-focus="strong"`.

Loading controls expose `aria-busy` and a decorative spinner; disabled controls use native attributes. Error and warning surfaces carry `role="alert"` / `role="status"` as appropriate.

## Live reference behavior

`apps/web/src/views/ComponentReference.tsx` renders a dedicated section per component (`#ref-<id>`, test id `reference-<id>`) through the Settings → Component reference section. The reference demonstrates:

- Button variants, sizes, loading and disabled states; IconButton states.
- Tooltip on hover and focus.
- Badge tones, Tabs keyboard navigation, SearchField clear control.
- ContextMenu open/close/focus restoration and toast emission.
- Dialog focus containment, Escape close and focus return.
- DataTable selection with Enter and Space.
- Empty, loading and error states; inspector and activity panels with a fixture record.
- Palette swatches and typography specimens sourced from the shared tokens.

The reference performs no API mutations; `vis-001-e-settings-reference.spec.ts` verifies this together with tooltips, tab arrow keys, menu focus, dialog trap/Escape, search clear, table keyboard activation and panel toggles.

## Styling conventions

- Component styles live in `apps/web/src/styles/components.css` (plus `base.css` for primitives).
- All colors reference semantic tokens; typography uses the three approved family stacks; density tokens scale spacing and control heights.
- Container queries (`container-type: inline-size` + `@container vis-panel (max-width: 520px)`) collapse reference grids and palette grids when a panel becomes narrow, independently of viewport width.
- `apps/web/tests/components.test.ts` covers component rendering contracts alongside the E2E reference flow.

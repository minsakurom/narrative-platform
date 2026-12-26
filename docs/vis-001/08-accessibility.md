# VIS-001 — Accessibility

## Implemented foundations

- **Landmarks and skip navigation**: skip link (`Skip to main content`) is the first tab stop, visibly styled on focus, targets `#main-content`, and main content receives programmatic focus on activation. Global navigation is an `aside` with labelled `nav`; contextual navigation is a labelled `nav`; page content is inside `main`.
- **Visible focus**: global `:focus-visible` style using `--focus-ring` (2px solid high-contrast focus color, 2px offset), never removed. The optional stronger focus mode widens it to 3px with an outer ring.
- **Keyboard operation**:
  - Global, contextual, footer and in-page links are native anchors.
  - Buttons, tab controls and form fields are native elements.
  - Tabs implement roving tabindex with ArrowLeft/ArrowRight and Home/End handling, updating `aria-selected` and tab panel content.
  - Context menus move focus to the first item on open, support menu keyboard navigation, and Escape restores focus to the trigger.
  - Dialogs move focus inside, trap Tab/Shift+Tab within the dialog, close on Escape and restore focus to the opener. Nested Escape handling lets an open dialog or menu consume Escape before shell panels close.
  - DataTable rows are focusable and activate selection with Enter or Space; sortable column headers expose button semantics.
  - SearchField exposes a real search landmark, a labelled input, a hint wired via `aria-describedby`, and a labelled clear button that appears only when there is text.
- **Icon-only controls**: IconButton requires an accessible `label`; ambiguous controls expose Tooltip which appears on hover and focus, is wired via `aria-describedby`, and hides on blur/Escape.
- **Live feedback**: loading states expose status semantics; errors and warning toasts use `role="alert"`, info/success use `role="status"` within a polite `aria-live` toast region. Form errors identify the failed operation and details.
- **Reduced motion**: user preference (`data-motion="reduced"`) and OS `prefers-reduced-motion: reduce` both reduce animation/transition durations to `0.01ms` and disable smooth scrolling. The OS media query works independently of the stored preference.
- **Text scaling**: Appearance text scale enlarges body/small/label typography across densities while preserving layout.
- **Contrast**: key text, action, status and focus color pairs are unit-tested to WCAG AA (`>= 4.5:1`), see `02-design-tokens.md`.

## Automated verification

`e2e/vis-001-h-accessibility.spec.ts` (3 tests, PASS) verifies with real keyboard input and computed styles:

1. Skip link first-tab focus, visible outline, Enter focuses `#main-content`; subsequent Tab focus is `:focus-visible` with a visible outline; topbar icon-only refresh tooltip appears on programmatic focus and hides on blur; Tabs arrow keys and roving tabindex; ContextMenu focus entry, Escape restore, Enter activation and toast emission; error toast `role="alert"` with dismiss control; Dialog initial focus, Shift+Tab/Tab trap, focus never leaves while tabbing, Escape restores opener focus; SearchField `aria-describedby`, clearing; DataTable Enter/Space row activation.
2. Reduced motion and stronger focus toggles apply immediately (`data-motion`, `data-focus`), transition duration drops below `0.05s`, a real keyboard-focused control has `3px` outline plus outer ring, stored preferences are correct and survive reload.
3. OS `reducedMotion: reduce` emulation suppresses transitions even while the stored preference remains `system`, and `no-preference` restores normal durations.

`vis-001-e-settings-reference.spec.ts` additionally covers tooltips, tabs, context menu, dialog trap/Escape, search, table keyboard use and panel toggles in the live component reference. `vis-001-g-responsive.spec.ts` checks layout adaptation and no horizontal overflow at five viewport sizes.

## Gaps / not executed

- **Automated axe-core / WCAG rule-engine scan**: NOT EXECUTED — no axe dependency is installed in this repository and none was added. Automated coverage consists of keyboard/computed-style assertions, ARIA attributes asserted through role/test queries, and contrast unit checks.
- **Manual screen-reader sessions** (NVDA/VoiceOver/JAWS): NOT EXECUTED in this environment.
- **Browser zoom/reflow beyond tested widths** (e.g. 200% zoom, forced colors mode): NOT EXECUTED.
- **Accessible name audit for every legacy view element**: partial — key shell, Home, environment and reference flows are asserted; legacy Overview/System are covered by foundation E2E only.

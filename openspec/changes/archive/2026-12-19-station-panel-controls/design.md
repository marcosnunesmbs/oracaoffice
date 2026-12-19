# Design

## Context

See `proposal.md` for motivation and `specs/workstation-access/spec.md` for behavioral requirements.

Today, `Station` in `src/main.tsx` renders an absolutely positioned `.station` panel at the right edge of `.stage` (`width: min(400px, calc(100% - 16px))`), while `NavPad` uses `.navpad.beside` with a hardcoded `400px` offset in `src/style.css`. The existing mobile breakpoint across `src/main.tsx` (`narrow()`) and `src/style.css` (`@media (max-width: 650px)`) is `650px`. User UI preferences (`sidebar`, `show-city`, `city-time-mode`) are stored in `localStorage` via `saved()` / `save()` from `src/data.ts`.

## Goals / Non-Goals

**Goals:**
- Allow minimizing and restoring the active `Station` without unmounting it (so history/screen polling, pending send state, and drafts remain intact).
- Provide a single-button cyclic desktop width control (`S` -> `M` -> `L` -> `S`) backed by `localStorage` and a shared CSS custom property `--station-w` so `.station` and `.navpad.beside` stay synchronized.
- Move the send action inline beside `<textarea>` as an icon-only button while preserving accessible naming (`aria-label="Enviar"`) and `.skill-list` positioning.

**Non-Goals:**
- Free-form drag resizing of the conversation panel.
- Opening multiple minimized conversations simultaneously (selection remains single-target).
- Changing camera behavior when opening, minimizing, or closing a station.

## Decisions

### 1. Preset definitions and pure helper (`S` / `M` / `L`)
- Define the ordered presets in a small exported helper (e.g., in `src/data.ts` or alongside UI helpers):
  - `S`: `400px` (default, matches current width)
  - `M`: `560px`
  - `L`: `740px`
- Provide pure helpers `parseStationWidth(value)` (falls back to `'S'` on invalid/missing stored values) and `nextStationWidth(current)` (`S -> M -> L -> S`) so they are unit-tested cleanly.
- **Alternative considered:** Percentage-based widths (`30%`, `50%`, `70%`). Rejected because on ultrawide monitors `70%` becomes overly stretched for prose while on 1024 px screens `30%` becomes too narrow; fixed pixel targets capped with `min(var(--station-w), calc(100% - 16px))` behave predictably across screen sizes.

### 2. Shared CSS custom property `--station-w` on `.stage`
- `Office` in `src/main.tsx` holds `stationWidth` (persisted via `saved('station-width', 'S')`) and `stationMinimized` (ephemeral boolean, reset to `false` whenever `choose()` selects a session).
- Pass `--station-w` as an inline CSS variable on `<section className="stage">` (e.g. `400px`, `560px`, `740px`, or `300px` when minimized).
- In `src/style.css`:
  - `.station` uses `width: min(var(--station-w, 400px), calc(100% - 16px))`.
  - `.navpad.beside` uses `right: calc(min(var(--station-w, 400px), 100% - 16px) + 16px)`.
  - Inside `@media (max-width: 650px)`, hide the width toggle button (`.station-width-btn { display: none; }`) and override `.station` width back to `calc(100% - 16px)` so mobile never inherits desktop `M`/`L` widths.
- **Alternative considered:** Measuring `Station` width with `ResizeObserver`. Rejected as unnecessary complexity since the panel uses discrete known widths.

### 3. Minimize without unmounting `Station`
- Keep `<Station>` mounted when `minimized` is `true`, rendering a compact `.station.minimized` dock pinned to `bottom: 8px; right: 8px` (`top: auto; width: min(300px, calc(100% - 16px))`).
- Keeping `<Station>` mounted preserves the live history/terminal polling loop, in-flight receipt/sending state, active tab, and draft automatically.
- The compact bar displays the avatar (`Bust` with status/notice ring), agent name or terminal title, compact status indicator (including `waiting` / `working` cues), a restore action (clicking the bar or the restore icon button), and a close button (`×`, calling `back`).
- Clicking any session via `choose(s)` in `Office` sets `stationMinimized` to `false` so selecting a new or existing session from the sidebar/map always opens it expanded.
- **Alternative considered:** Lifting polling state out of `Station` and rendering a separate minimized component. Rejected because it would duplicate state management for no benefit.

### 4. Inline icon-only send button in `.composer`
- Structure `.composer` with `position: relative` as the anchor for `.skill-list`, containing a `.composer-row` (`display: flex; align-items: flex-end; gap: 6px;`) that wraps `<textarea id="message">` (`flex: 1; min-width: 0; margin: 0;`) and `<button type="submit" className="send-btn" aria-label="Enviar" title={busy ? 'Enviando…' : 'Enviar'}>`.
- Keeping `aria-label="Enviar"` preserves screen-reader clarity and matches existing Playwright selectors (`getByRole('button', { name: 'Enviar', exact: true })`).
- While `busy` is `true`, disable the button and provide subtle visual feedback (opacity / aria-busy) without breaking the accessible label.

### 5. Header actions and icons
- Add two small SVG icon paths to `Icon` in `src/main.tsx`:
  - `minimize`: horizontal line at bottom (`M5 18h14`)
  - `maximize` / `restore`: chevron up or expand box (`M6 15l6-6 6 6` or `M4 14h6v6 M20 10h-6V4` — reusing `up` or dedicated `restore` icon)
  - `width`: horizontal double-headed arrow (`M4 12h16 M8 8l-4 4 4 4 M16 8l4 4-4 4`)
- Header layout: `[<- Back] [Bust] [Name + Title (flex: 1; min-width: 0)] [Width S/M/L (desktop only)] [Minimize]`.

## Risks / Trade-offs

- **[Risk] Narrow desktop viewport (651 px – 800 px) with `L` (740 px) selected** → Mitigation: `min(var(--station-w), calc(100% - 16px))` prevents overflow, and if `NavPad` collides with `.stage` left edge, `right` clamping or hiding `.navpad.beside` when the remaining viewport is too narrow (`@media (max-width: 920px)` for `L`, or clamping) keeps controls tidy.
- **[Risk] `tests/browser.mjs` relies on `getByRole('button', { name: 'Enviar', exact: true })` and `Voltar ao escritório`** → Mitigation: Keep `aria-label="Enviar"` on the icon-only send button and keep `aria-label="Voltar ao escritório"` on the back button unchanged.
- **[Risk] Minimized state stale if user closes via `back` and reopens another agent** → Mitigation: Reset `stationMinimized` to `false` inside `choose()` for every selection change (including `null`).

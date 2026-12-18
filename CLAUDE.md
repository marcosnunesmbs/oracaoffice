# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Orca Office is a local 3D "virtual office" for the Orca IDE running on this machine. Every Orca project is a room, every agent session (Claude, Codex, Antigravity, terminal agents) is a character at a desk. You can click a character to read its history, continue the chat, or mirror its terminal screen. UI text, specs and messages are in Portuguese (pt-BR) — keep that.

## Commands

Requires Node.js 22.12+ and Orca running locally (Windows is the primary target).

```powershell
npm ci
npm run dev        # Express + Vite middleware on http://127.0.0.1:4317 (no HMR)
npm run build      # tsc --noEmit + vite build → dist/
npm start          # serve dist/ (build first)
npm test           # unit tests: tsx --test tests/*.test.ts
npx tsx --test --test-name-pattern "assentos" tests/office.test.ts   # single test by name
# dev only: http://127.0.0.1:4317/tests/pose.html?pulses=1 (with npm run dev) shows every gesture/pose side by side
node scripts/icons.mjs   # regenerate the PWA icons in public/ (PNGs + favicon.ico) from the header logo, via Playwright/Edge
node tests/browser.mjs   # UI walkthrough in headless Edge; needs the server running; inventory/history/screen/message are mocked via page.route
node tests/live-chat.mjs --create-test-session          # REAL: launches an Orca agent session and sends 2 messages — only with user consent
node tests/live-chat.mjs --resume-test-session <uuid>   # REAL: reuse an existing test session
```

Env vars: `PORT` (default 4317), `ORCA_CLI_COMMAND` (Orca CLI path; otherwise `%LOCALAPPDATA%/Programs/orca/resources/bin/orca.exe`, then `orca` / `orca-ide` on PATH), `OFFICE_URL` and `BROWSER_CHANNEL` (default `msedge`) for the browser tests.

There is no lint script and no vite config file. Vite runs with defaults in middleware mode from `server/index.ts`.

## Architecture

**Single process, single origin.** `server/index.ts` (Express) serves the API, the GLB models at `/kit` (from both `assets/kit-office` and `assets/kit-modern-restaurant-cafe`, merged under one prefix), and the client (Vite middleware with `--dev`, `dist/` otherwise). It binds only to `127.0.0.1` and rejects requests whose `Host`/`Origin` is not this loopback origin, and any POST without a matching `Origin`. Keep that check when you add routes.

**Orca bridge (`server/orca.ts`).** Every Orca call goes through `call(args)`. It runs `execFile` on the Orca CLI with `--environment local --json` (or only `--json` with `{ host: true }`, for host-only commands like `account list` that refuse `--environment`) and returns `envelope.result`. There's a 25 s timeout, and errors are mapped to pt-BR messages. `inventory()` runs `repo list`, `worktree list`, `agent list` and `terminal list` in parallel. If `agent list` is truncated, it re-pages by worktree. `normalize()` then turns that into `{projects, people, screens, partial}`:
- A room belongs to a repo id, and a person's id is the `orcaSessionId`.
- A terminal is linked to an agent through workspace + `paneKey` matched against the terminal's `tabId:leafId`.
- Unknown fields map to state `unknown`. They are never guessed.

`messageArgs`/`deliverMessage` pick the delivery channel:
- Chat sessions use `agent send orca_session_id:<id>`.
- Terminal agents use `orchestration send --to <terminal handle>`, with the body written to a temp `--body-file`.
- Sending is refused for `sleeping`/`unknown` sessions.

**Polling feed (`server/feed.ts`).** One `Feed` is shared by all clients. It polls only while at least one SSE listener exists. The next round starts after the previous one finishes, with exponential backoff on failures (max 30 s). `reconcile()` is the core rule:
- A turn-completion `note` (the speech bubble) fires only on an observed `working → done` transition while polling is *continuous*. So nothing fires on the first load, after an error or gap, or on a partial inventory.
- People missing from a new read stay in the room as `unknown` with `lastSeen`, and `missing` holds the time of the first *complete* read without them. Orca never confirms that a session ended (closing a window only drops it from `agent list`), so after `grace(kind)` they are dropped: 1 min for chats, 5 min for everything else, because a terminal agent put to sleep mid-turn also leaves the list. Partial reads neither start nor advance that clock.
- On a partial read, rooms that were already known are kept.

**Wire protocol.** `/api/events` (SSE) sends packets with a monotonically increasing `revision`. The first packet is a full `base`, and later packets are diffs (`changed` rows + `removed` ids per collection). `src/data.ts:useOffice` applies them with `applyPacket`. If a revision is skipped, it closes and reconnects to get a fresh base. Other endpoints:
- `/api/snapshot`: current base.
- `/api/history/:id`: `agent read --limit 100` (the CLI default of 20 entries is eaten by tool calls in a long turn), shaped by `historyView()` in `server/history.ts` into `{messages, limited, working, tool}`. `working` follows the read's top-level `state`, and `tool` is only the name of the latest `running` tool while the turn runs; no other tool field leaves the server.
- `POST /api/reveal/:id`: the "Abrir no Orca" shortcut. For a terminal agent with a live screen it runs `terminal switch --terminal <screen handle>` and returns `{shown:true}`. Orca's CLI can't focus a chat tab (`terminal switch` takes only terminal handles), so for a chat it runs `agent show` and `worktree activate --worktree id:<worktreeId>`, returning `{shown:false, opened:true, where:{project,title}}`. Any failure returns `{shown:false, where}`. Answering confirmations/permissions/choices from the office is not possible (Orca exposes no command for chats).
- `/api/screen/:id`: `terminal read --screen`, only for live screens.
- `/api/usage`: provider usage limits (5 h, weekly, monthly) from `orca account list` (`server/usage.ts`). `normalizeUsage()` builds each provider field by field (whitelist) so e-mails, account ids and auth metadata from that response never reach the browser. `UsageReader` reads only when asked, one CLI call at a time, caches ~55 s, and keeps each provider's last good values as `stale` after a failure.
- `/api/skills`: installed skills from `orca skills installed` (`server/skills.ts`). `normalizeSkills()` keeps only name, description and providers (merged per name), so ids, source labels and paths stay on the server. `SkillReader` reads only when asked, one CLI call at a time, caches ~60 s and keeps the last good list after a failure.
- `POST /api/message/:id`: send a message. Each POST carries a client-generated UUID `action` that serves as an idempotency key. Receipts are kept for 1 h, so a retry reuses the same job instead of sending twice. The endpoint returns 409 when the inventory is stale (more than 60 s old or in error).

**Client.** `src/main.tsx` holds the HUD (its counters — salas, agentes, trabalhando, terminais, aguardando — are `StatChip` dropdowns scoped to the current room; picking an entry selects that room/agent/terminal), the room directory (projects expand to list their agents with bust, name, title, provider and time since `stamp`; expansion persisted under `expanded`; search matches project, agent name, title or provider) and the `Station` panel (history, send form with a per-session draft and one pending send per session, terminal mirror). While the agent is `working` (or the history says `working`), the end of the conversation shows an animated "..." with "Usando <tool>…", history is re-read every 2 s, and the field and Enviar are disabled ("Aguarde o agente terminar o turno.") with the draft kept. An `attention` agent gets the "Aguardando você" notice with an "Abrir no Orca" button (`/api/reveal`) instead of the form. In chat sessions, typing "/" at the start of the message opens the agent's skills (`src/skills.ts`: filtered by provider, with Antigravity listed by Orca as `agent-skills`); picking one inserts `/name ` (`$name ` for Codex, which also opens the list with "$") without sending. Terminal agents get no list, since their messages arrive wrapped by `orchestration send`. The mirror is polled only while the panel is open, and a late response is discarded via `AbortController` when the selection changes. The 3D office is split into pure modules (testable in Node, see `tests/life.test.ts`) and the R3F scene:
- `src/world.ts` — `buildWorld(snap, seats)` lays out the open-plan floor: blocks of 4 project pods (2 above, 2 below a central band, `dir` = ∓1) and one fun island per block in the band, cycling lounge → games → café → garden. It returns rooms, islands (`items` to render + `spots` where agents can sit/stand, each with an `approach` point), end-wall decor, obstacle rects (`obstacles`, plus `tall`: the subset above eye height that blocks the view) and bounds. Front of every kit model is +Z at rotation 0.
- `src/life.ts` — `Nav` (0.2 m grid A* with line-of-sight smoothing) and `Life`, the director: `working`→desk (type), `attention`→desk (raised hand), `sleeping`→a free sofa (else desk), `done`/`idle`→linger, then every 20–60 s a free island spot (own block weighted ×2) or a chat with another idle agent in the band. Spots are exclusive. It also holds the pure first-person helpers: `stepPerson` (collision step that slides along walls), `seen` (line of sight against `world.tall`) and `vantage` (where to land next to a target: in front or beside it first, clear of other people).
- `src/characters.ts` — loads the 5 kit character makers (`.mjs` via `import.meta.glob`) and derives a deterministic `persona(id)` (model, figure, age, build, expression, skin/hair/clothes) so each agent looks different but stable. It also draws a stable random pt-BR name matching the figure (`nameOf`/`firstName`), drawn *last* so names never change anyone's looks — keep new draws at the end of `persona()`.
- `src/portrait.ts` — `usePortrait(id)`: renders each agent's head-and-shoulders once with one hidden WebGL renderer and caches a data URL (sidebar `AgentLink`, `Station` heading, roster). Don't add per-row canvases; browsers cap WebGL contexts.
- `src/motion.ts` — bone animation for every `Act` plus chat gestures (talk, nod, laugh, wave). `gaze()` gives the head/chest turn towards the user's eye (head ±70°, chest +30°, null beyond 4 m or behind), passed to `animate` as `look`. Rig: arm down is `Arm.z = -sign*1.28`; raise with negative `Arm.x` (not Z).
- `src/drive.ts` — camera driving shared by the on-screen pad (`NavPad` in `main.tsx`, hold to keep moving) and the keyboard (`useDriveKeys`: arrows/WASD move, Shift+←/→ or Q/E turn, Shift+↑/↓, +/− or PageUp/Down zoom, Home reframes). UI only presses/releases axes; `Camera` applies them per frame. Keys are ignored while typing in inputs, the `Station` or the sidebar. `useView()` holds the view (`orbit` | `person`, persisted under `view`), and `drive.flash` darkens the stage while the user is teleported.
- `src/scene.tsx` — `RoomView`, `IslandView`, `Avatar` (follows `life.goal` along `life.nav.path`, sits/stands, props in `attach-righthand`), `Director` (ticks `Life` twice a second), `Camera` (orbit: framing persisted under `camera2`, a selected agent is followed as it walks until the user pans; first person: eye at 1.6 m, pose persisted under `person`, `OrbitControls` disabled, drag-to-look on the canvas without pointer lock, selection teleports via `vantage` and is not followed). Scene `onClick`s go through `tapped(e)` so a drag starting on an object never selects it. In first person, `Tag`s keep a constant pixel size (`InPerson` context) and the selected `Avatar` looks at the user (`me.eye`). In dev, `window.officeCamera()` exposes the camera and agent positions for `tests/browser.mjs`. Skinned models must be cloned with SkeletonUtils (`cloneRig`), not `scene.clone()`.

Seat indexes come from `allocate()` and are persisted in `localStorage` (`orca-office:*` keys), so existing sessions keep their desks when others join. Unread turn completions (`notices` in `useOffice`) are persisted under `orca-office:notices` and stay highlighted (green glowing balloon over the avatar, compact dot when the camera is far; blinking bust in the sidebar and roster) until the agent is selected. `pruneNotices()` drops a highlight when the agent goes back to `working` or a full base no longer lists it. While highlighted, the agent is in `Life` mode `wait` (seated at its desk, relaxed); once read it lingers 8–20 s before roaming. Server types (`Packet`, `Person`, `Inventory`) are imported directly by the client from `server/*.ts`.

**Layout and theme.** The 3D stage (`section.stage`) fills everything except a 38px top bar and a collapsible sidebar. The HUD, tools, roster and `Station` are absolutely positioned *inside* the stage, so the fullscreen button keeps them visible. Fullscreen uses the Fullscreen API on the stage and falls back to a CSS `.focus` overlay (Esc exits). The colors follow the Orca theme that is currently active:
- `server/theme.ts` reads Orca's settings read-only from `<userData>/orca/profiles/local-default/profile-state.db` (`node:sqlite`, `settings` document). It uses the fields `theme` (`system|dark|light`) and `pluginAppThemeDark`/`pluginAppThemeLight`/`pluginAppTheme`.
- A plugin theme reference has the form `plugin:<publisher.plugin>/<themeId>`. It is resolved through `plugins/<id>/current`, then `orca-plugin.json`, then the theme JSON's `tokens`.
- `/api/theme` serves the result. `src/theme.ts` polls it, resolves `system` with `prefers-color-scheme`, and writes the tokens (`--background`, `--card`, `--popover`, `--border`, `--primary`, `--muted-foreground`, `--sidebar*`…) as CSS variables.
- `style.css` must use only those variables, plus the fixed `--ok`/`--ask`/`--crit` status colors. The scene's background, grid and lights take the theme from the `look` prop.
- `server/palette.ts` holds the types and fallback palettes without Node imports, because the client imports it.

**PWA.** `public/` (served by Vite in dev, copied to `dist/`) holds `manifest.webmanifest`, `favicon.ico`, `icons/` (generated by `scripts/icons.mjs`; edit the script, not the PNGs) and `sw.js`. The service worker only exists for installability: it caches nothing and answers only a failed page navigation with an offline notice. Never let it cache `/api`, SSE, `/kit` or the bundles. Install needs a secure context (`127.0.0.1`/`localhost`, or HTTPS); a plain-HTTP LAN address can't install.

**Assets.** `assets/kit-office` is a Polyfork kit (`KIT.md`, `API.md`, `LAYOUT.json`, `PARTS.json`, `LICENSE.txt`/`CREDITS.txt`). Models are loaded by name with `useGLTF('/kit/<name>.glb')`. `assets/kit-modern-restaurant-cafe` provides the café/lounge props and the character makers.

## Specs

OpenSpec is used (`openspec/`). The current behavior contracts are in `openspec/specs/office-presence/spec.md` (rooms, seating, activity, turn notifications, interrupted inventory) and `openspec/specs/workstation-access/spec.md` (station selection, continuing the conversation, terminal screens). The original design is archived in `openspec/changes/archive/2026-12-18-add-virtual-orca-office/design.md`. README also records the measured polling cadence: a full inventory takes about 2–3 s, plus a 2 s pause between rounds.

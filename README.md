<p align="center">
  <img src="public/icons/icon.svg" width="112" alt="Orca Office logo" />
</p>

<h1 align="center">Orca Office</h1>

<p align="center">
  A 3D virtual office for your <b>Orca</b> agent sessions.<br />
  Every project is a room, every agent is a character at a desk — click one to read its history, reply, or mirror its terminal.
</p>

<p align="center">
  <img alt="Node.js 22.12+" src="https://img.shields.io/badge/node-22.12%2B-339933?logo=node.js&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="React Three Fiber" src="https://img.shields.io/badge/React%20Three%20Fiber-9-000000?logo=react&logoColor=61DAFB" />
  <img alt="Platform: Windows" src="https://img.shields.io/badge/platform-Windows-0078D4?logo=windows&logoColor=white" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white" />
</p>

<p align="center">
  <img src="docs/screenshot.png" alt="Orca Office in English: a project room with agents at their desks, one waiting for the user (orange) and one that just finished its turn (green)" width="900" />
</p>

> The interface speaks **English** and **Brazilian Portuguese**. It follows Orca's language by default; the globe button in the top bar switches it for everyone. See [Language](#language).

---

## Table of contents

- [Features](#features)
- [Requirements](#requirements)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Using the office](#using-the-office)
- [Your character](#your-character)
- [Language](#language)
- [Install as an app (PWA)](#install-as-an-app-pwa)
- [Remote access and security](#remote-access-and-security)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [Development](#development)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)
- [Credits and licences](#credits-and-licences)

## Features

**See every session at a glance**
- Each Orca project becomes a room in an open-plan floor; each agent session (Claude, Codex, Antigravity, Copilot, Gemini and terminal agents) gets its own desk, which it keeps across reloads.
- Every agent is a distinct, stable character with a random name, a portrait and its provider's logo.
- Live state from Orca: *working* agents type at their desks (with code floating up), *sleeping* ones nap on a sofa, idle ones wander to lounge, games, café and garden islands or chat with each other.
- **Orange** highlight when an agent needs you (confirmation, permission or choice), **green** highlight with a speech balloon when an agent finishes a turn you haven't read yet. Both have a button in the top bar ("waiting" / "I'm done") listing those agents.

**Work with your agents**
- The station panel shows the conversation history with Markdown rendering, the tool the agent is currently running, and a send form with per-session drafts.
- Safe delivery: each send carries an idempotency key, so retries never send twice; sending is refused while the inventory is stale.
- Type `/` (or `$` for Codex) to pick one of the agent's installed skills.
- Mirror the screen of terminal agents, and jump to the session in Orca with "Open in Orca".
- Provider usage limits (5 h, weekly, monthly) as chips in the top bar.

**Get around**
- Orbit camera with automatic framing, follow-the-agent, on-screen pad and keyboard controls.
- In third person, the camera follows above and behind your character. Move the mouse to adjust the angle and use the wheel to bring the camera closer or farther. The crosshair identifies nearby agents, terminals, seats and cats. Click an agent to approach it, or walk over and sit on an available sofa or chair. Walls and tall furniture fade when they cover your character.
- Counters, a searchable project directory, hide projects you don't care about, fullscreen.
- Optional city around the office with a real-time sky (sun, moon phase, stars), street lights, traffic, and windows and a door on the street side of the office.
- Colors follow the theme currently active in Orca, including plugin themes.
- Choose from 36 Polyfork models in three groups (everyday and work, film, history and fantasy), generate variations, and adjust proportions, colors, eyewear, watches and model-specific options such as hats, armour or a held sword. Your saved character follows you across devices. Agents wear the same models, minus the child-sized ones and any weapons.
- Interface in English or Brazilian Portuguese: it follows Orca's language by default, and the globe button in the top bar sets one for the whole office.

## Requirements

- **Windows** (primary target; other platforms are untested).
- **Node.js 22.12+**.
- **Orca** installed and running on the same machine. The office talks to it only through the Orca CLI.
- Microsoft Edge (or Chrome) for the optional browser tests and icon generation.

## Quick start

```powershell
git clone https://github.com/marcosnunesmbs/oracaoffice.git
cd oracaoffice
npm ci
copy .env.example .env    # then set ADMIN_PASSWORD in .env
npm run dev
```

Open <http://127.0.0.1:4317>, enter the password, and the office appears with your Orca projects. It also works inside Orca's embedded browser.

For a production build:

```powershell
npm run build   # type-check + bundle into dist/
npm start       # serve dist/
```

## Configuration

Settings are read from environment variables or from a `.env` file in the project folder (`.env` is git-ignored; see `.env.example`).

| Variable | Default | Description |
|---|---|---|
| `ADMIN_PASSWORD` | — | **Required.** Password for the sign-in screen. The server refuses to start without it. |
| `SESSION_SECRET` | random per start | Secret that signs session cookies. Without it, every restart signs everyone out. |
| `PORT` | `4317` | HTTP port. |
| `HOST` | `0.0.0.0` | Address to listen on. Use `127.0.0.1` to keep the office on this machine only. |
| `ALLOWED_ORIGINS` | — | Comma-separated extra `http(s)` origins allowed to open the office, e.g. a domain behind a tunnel. |
| `ORCA_OFFICE_DATA` | per-user app data | Folder for the office's own `settings.json` (language, character, shared preferences, desk assignments and unread alerts). Defaults to `%APPDATA%\orca-office` on Windows. |
| `ORCA_CLI_COMMAND` | auto | Path to the Orca CLI. Otherwise `%LOCALAPPDATA%\Programs\orca\resources\bin\orca.exe`, then `orca` / `orca-ide` on `PATH`. |

## Using the office

| Action | Orbit view | Third person |
|---|---|---|
| Look around | Drag to orbit, wheel to zoom | Click the scene to capture the mouse and aim with the dot in the middle (Esc or Tab let go); on touch, drag to look |
| Move | Arrows / WASD, on-screen pad | Arrows / WASD walk |
| Turn | Shift + ←/→ or Q / E | Q / E |
| Zoom | Shift + ↑/↓, + / −, PageUp / PageDown | Wheel, Shift + ↑/↓, + / −, PageUp / PageDown (camera distance, 1.6–8 m, remembered) |
| Re-frame / go to selection | Home | Home (teleports again) |
| Open an agent | Click it, its desk, a counter entry or the directory | Aim and click it to teleport next to it |
| Sit / stand up | — | Click a free seat within reach, or F with it in the crosshair; F or walking stands up |

Keys are ignored while you type in the station, the sidebar or the character panel. The toolbar on the right opens your character, toggles third person, the city (and its time of day: local clock, fixed night, fixed day) and fullscreen.

## Shared office preferences

All browsers signed in to the same office share one set of preferences. When upgrading, first open the office in the browser and at the address where you used it before. After sign-in the office imports only settings that the server has yet to save. An older browser cannot restore a dismissed alert or replace an existing choice during import.

The server saves hidden and expanded projects, the desktop sidebar, station width, view mode, orbit camera, character position, city visibility, time mode and desk assignments. A new visit restores the saved view. The local clock option uses the viewing device's time. Open tabs receive project, city and alert changes as they happen. Selecting an agent clears that turn's green highlight everywhere. The server keeps a short reply excerpt in `settings.json` while the alert is unread.

## Your character

Open the shirt button in the scene toolbar to choose a model. Generate a variation or edit proportions, colors and accessories. Each model keeps its draft while the editor is open. **Save** applies the current draft. Esc or **Cancel** discards the changes.

<p align="center">
  <img src="docs/character-editor.png" alt="The character editor on desktop: a rotating preview of the character next to the model picker, proportion sliders, accessories and color swatches" width="900" />
</p>

- The editor and server share a per-model catalog. After changing the modules in `assets/polyfork-people/`, regenerate the catalog with `node scripts/people-catalog.mjs`. Older saved appearances carry over compatible colors, build, glasses and watches.
- The look is saved in `settings.json` under `ORCA_OFFICE_DATA`, next to the language, so your phone and every other browser show the same character; open tabs pick it up when you come back to them.

## Language

The office comes in English and Brazilian Portuguese, and every piece of text follows the chosen language: directory, counters, station, usage limits, sign-in screen, the labels inside the 3D scene and the offline notice.

- **Automatic (default).** The office uses Orca's interface language. When Orca follows the system, the machine's language decides; anything other than Portuguese or English falls back to English.
- **Fixed.** The globe button beside "Sign out" offers *Automatic*, *Português (Brasil)* and *English*. The choice applies at once in that tab, reaches other open tabs and devices within a few seconds, and is shared by everyone who signs in.
- The choice is saved in `settings.json` under `ORCA_OFFICE_DATA` (by default `%APPDATA%\orca-office`), so it survives restarts. Orca's own files are never touched.

Content that comes from Orca (session titles, messages, skill descriptions, Orca's own error messages) is shown as is.

<p align="center">
  <img src="docs/screenshot-pt-BR.png" alt="Orca Office em português: a estação aberta com a conversa de um agente" width="900" />
</p>

## Install as an app (PWA)

Orca Office can be installed as a standalone app. Open it at `http://127.0.0.1:4317` or `http://localhost:4317` (or over HTTPS) in Edge or Chrome and choose **Install app** in the address bar. It gets its own window and an entry in the Start menu and taskbar.

The service worker exists only to make the app installable: it caches no app code or data, so conversations and the app itself always come from the local server. The only thing it keeps is the office's last language, so that when the server is off the offline notice (with a retry button) shows in that language. Browsers don't offer installation on a plain-HTTP LAN address.

## Remote access and security

The office can reach your Orca sessions and send messages to them, so it is protected even though it runs locally:

- **Password.** A single admin password protects every API route and the 3D models. Sessions last 7 days in an `HttpOnly`, `SameSite=Lax` cookie (marked `Secure` over HTTPS). Five wrong passwords within a minute block the client for the rest of that minute. "Sign out" revokes the session.
- **Host and Origin checks.** Requests are accepted only for the machine's own names and addresses (loopback, `localhost`, computer name, interface IPs) or for `ALLOWED_ORIGINS`. Any other `Host` or a mismatched `Origin` gets `403`, and every `POST` must carry a matching `Origin`. This blocks other websites and DNS rebinding.
- **LAN access.** By default the server listens on all interfaces, so other devices on your network can open `http://<your-ip>:4317` and sign in. Set `HOST=127.0.0.1` to disable that.
- **Public access.** To publish it through a tunnel (e.g. Cloudflare Tunnel), add the public origin to `ALLOWED_ORIGINS` and use a strong password. Behind a local tunnel, the sign-in rate limit uses the visitor address the tunnel reports.
- **Privacy.** Usage limits and skills are filtered field by field on the server; e-mails, account ids, auth metadata, skill paths and tool payloads never reach the browser.
- **Orca settings** are read read-only (for the theme and the language); the office never writes to Orca's files. Its own choices live in `settings.json` under `ORCA_OFFICE_DATA`.

## How it works

```
 Browser (React + three.js)                    Node.js server (Express)                Orca
┌───────────────────────────┐   SSE diffs   ┌──────────────────────────────┐  CLI  ┌────────────┐
│ 3D office, HUD, station   │ ◀──────────── │ Feed: polls only while a tab │ ────▶ │ orca --json│
│ applies packets by        │   REST/POST   │ is open, reconciles states,  │       │ repo/agent/│
│ revision, reconnects on   │ ────────────▶ │ announces finished turns     │       │ terminal...│
│ gaps                      │               │ auth · host/origin checks    │       └────────────┘
└───────────────────────────┘               └──────────────────────────────┘
```

- **Orca bridge.** Every call runs the Orca CLI with `--json` (25 s timeout; failures are sent to the browser as error codes and translated there). An inventory round runs `repo list`, `worktree list`, `agent list` and `terminal list` in parallel and normalizes them into projects, people and screens. Unknown fields become the state `unknown`; nothing is guessed.
- **Polling feed.** One feed is shared by all tabs and polls only while at least one is connected. Each round starts after the previous one finishes, with exponential backoff on failures (up to 30 s).
- **Turn announcements.** A "turn finished" balloon fires only on an observed `working → done` transition during continuous polling, never on the first load, after a gap, or on a partial read.
- **Closed sessions.** Orca never confirms that a session ended, so a session missing from complete reads is kept as *unknown* and removed after 1 minute (chats) or 5 minutes (terminal agents).
- **Wire protocol.** `/api/events` streams a full base followed by revisioned diffs; a skipped revision makes the client reconnect for a fresh base.

**Measured cadence.** With 13 rooms, 13 sessions and 8 terminals on Windows, a full inventory takes about 2–3 s, plus a 2 s pause between rounds, so updates land every ~4.5–5 s. Activity that starts and ends inside one interval can be missed. The UI applies a new packet within ~10–30 ms. A CLI call that hits the 25 s timeout is reported and polling recovers without a restart; closing every tab stops polling.

## Project structure

```
server/            Express app, Orca CLI bridge, feed, auth, theme, usage and skills readers
src/               React client: HUD, station, 3D scene and its pure, testable modules
  i18n/            interface catalogs (pt-BR, en) and the translate helpers
  world.ts         floor layout: project pods, leisure islands, obstacles
  life.ts          navigation grid, agent routines, third-person helpers
  scene.tsx        R3F scene: rooms, avatars, camera (orbit + third person)
  follow-camera.ts Third-person framing and crosshair alignment
  city*.ts(x)      optional city, sky and traffic
public/            PWA manifest, icons, favicon and service worker
assets/            Polyfork 3D kits (GLB models and character makers)
openspec/          behavior specs (source of truth) and archived changes
tests/             unit tests (*.test.ts) and browser walkthroughs (*.mjs)
scripts/          icons.mjs (PWA icons from the header logo), screenshots.mjs (README images)
```

## Development

```powershell
npm test                 # unit tests (node:test via tsx)
npx tsx --test --test-name-pattern "assentos" tests/office.test.ts   # a single test
npm run build            # type-check + production bundle
node tests/preferences-browser.mjs  # two isolated browser profiles after npm run build
node tests/browser.mjs   # UI walkthrough in headless Edge (server running, ADMIN_PASSWORD set)
node scripts/icons.mjs   # regenerate public/ icons and favicon.ico
node scripts/screenshots.mjs   # regenerate the README screenshots (dev server running, mocked data)
```

- `npm run dev` runs Express with Vite in middleware mode; there is **no HMR** and no server watch: reload the page after client changes and restart it after server changes.
- `tests/browser.mjs` signs in with `ADMIN_PASSWORD` (from the environment or `.env`) and mocks inventory, history, screens and sends, so it never touches your real sessions. Use `OFFICE_URL` and `BROWSER_CHANNEL` to point it elsewhere.
- `http://127.0.0.1:4317/tests/pose.html?pulses=1` (dev only) shows every character pose and gesture side by side; `tests/wardrobe.html` (`?page=0..3`, `?variation=1`, `?extras=1`, `?sit=1`) shows the bases nine per page, with accessories and poses; `tests/cats.html` (`?act=roll`, `?t=1.5`) shows the cats' click actions.
- `vite.config.ts` only exposes the kit's full character generator (the kit's own `createAsset()` dresses a fixed outfit); never edit the kit files.
- ⚠️ `node tests/live-chat.mjs --create-test-session` launches a **real** Orca agent session and sends it messages. Run it only on purpose.
- Behavior is specified with [OpenSpec](https://github.com/Fission-AI/OpenSpec) in `openspec/specs/` (presence, station, life, identity, navigation, theme, usage limits, local service, access control, city). Update the matching spec when behavior changes and keep `openspec validate --specs --strict` passing.
- `CLAUDE.md` holds a detailed architecture guide, useful for humans and coding agents alike.

## Known limitations

- Approvals, permissions and choices can't be answered from the office: Orca exposes no command for them, so "Open in Orca" takes you there instead.
- Orca's CLI can't focus a chat tab; for chats, the office activates the worktree and tells you which session to open.
- State comes from polling every few seconds, so very short turns may go unnoticed.

## Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a branch.
2. Put every UI string in both catalogs under `src/i18n/` (same keys and placeholders), and use only the theme CSS variables in `src/style.css`.
3. Add or update tests and the matching OpenSpec spec.
4. Run `npm test`, `npm run build` and, if you touched the UI, `node tests/browser.mjs`.
5. Open a pull request describing the change.

Any new API route must stay behind the Host/Origin check and the session check.

## Credits and licences

3D models and character makers come from [Polyfork](https://polyfork.dev) kits in `assets/` (`kit-office`, `kit-modern-restaurant-cafe`, `polyfork-city`, `polyfork-decor`, `polyfork-people`). Each kit folder carries its own `LICENSE.txt` and/or `CREDITS.txt`:

- The mesh files (`.glb`) are available under **CC BY 4.0** (credit lines in each `CREDITS.txt`) or the Polyfork licence.
- The character makers (`.mjs`) and anything else in those kits are under the **Polyfork licence only** — see <https://polyfork.dev/licensing>.

Orca Office is an independent project and is not affiliated with the Orca team. A license for the project's own source code has not been chosen yet.

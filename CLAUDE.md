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
node tests/browser.mjs   # UI walkthrough in headless Edge; needs the server running; inventory/history/screen/message are mocked via page.route
node tests/live-chat.mjs --create-test-session          # REAL: launches an Orca agent session and sends 2 messages — only with user consent
node tests/live-chat.mjs --resume-test-session <uuid>   # REAL: reuse an existing test session
```

Env vars: `PORT` (default 4317), `ORCA_CLI_COMMAND` (Orca CLI path; otherwise `%LOCALAPPDATA%/Programs/orca/resources/bin/orca.exe`, then `orca` / `orca-ide` on PATH), `OFFICE_URL` and `BROWSER_CHANNEL` (default `msedge`) for the browser tests.

There is no lint script and no vite config file. Vite runs with defaults in middleware mode from `server/index.ts`.

## Architecture

**Single process, single origin.** `server/index.ts` (Express) serves the API, the GLB models at `/kit` (from `assets/kit-office`), and the client (Vite middleware with `--dev`, `dist/` otherwise). It binds only to `127.0.0.1` and rejects requests whose `Host`/`Origin` is not this loopback origin, and any POST without a matching `Origin`. Keep that check when you add routes.

**Orca bridge (`server/orca.ts`).** Every Orca call goes through `call(args)`. It runs `execFile` on the Orca CLI with `--environment local --json` and returns `envelope.result`. There's a 25 s timeout, and errors are mapped to pt-BR messages. `inventory()` runs `repo list`, `worktree list`, `agent list` and `terminal list` in parallel. If `agent list` is truncated, it re-pages by worktree. `normalize()` then turns that into `{projects, people, screens, partial}`:
- A room belongs to a repo id, and a person's id is the `orcaSessionId`.
- A terminal is linked to an agent through workspace + `paneKey` matched against the terminal's `tabId:leafId`.
- Unknown fields map to state `unknown`. They are never guessed.

`messageArgs`/`deliverMessage` pick the delivery channel:
- Chat sessions use `agent send orca_session_id:<id>`.
- Terminal agents use `orchestration send --to <terminal handle>`, with the body written to a temp `--body-file`.
- Sending is refused for `sleeping`/`unknown` sessions.

**Polling feed (`server/feed.ts`).** One `Feed` is shared by all clients. It polls only while at least one SSE listener exists. The next round starts after the previous one finishes, with exponential backoff on failures (max 30 s). `reconcile()` is the core rule:
- A turn-completion `note` (the speech bubble) fires only on an observed `working → done` transition while polling is *continuous*. So nothing fires on the first load, after an error or gap, or on a partial inventory.
- People missing from a new read stay in the room as `unknown` with `lastSeen`.
- On a partial read, rooms that were already known are kept.

**Wire protocol.** `/api/events` (SSE) sends packets with a monotonically increasing `revision`. The first packet is a full `base`, and later packets are diffs (`changed` rows + `removed` ids per collection). `src/data.ts:useOffice` applies them with `applyPacket`. If a revision is skipped, it closes and reconnects to get a fresh base. Other endpoints:
- `/api/snapshot`: current base.
- `/api/history/:id`: `agent read`.
- `/api/screen/:id`: `terminal read --screen`, only for live screens.
- `POST /api/message/:id`: send a message. Each POST carries a client-generated UUID `action` that serves as an idempotency key. Receipts are kept for 1 h, so a retry reuses the same job instead of sending twice. The endpoint returns 409 when the inventory is stale (more than 60 s old or in error).

**Client.** `src/main.tsx` holds the HUD, the room directory and the `Station` panel (history, send form with a per-session draft and one pending send per session, terminal mirror). The mirror is polled only while the panel is open, and a late response is discarded via `AbortController` when the selection changes. `src/scene.tsx` is the React Three Fiber scene:
- `RoomView` builds each room from kit models.
- `Avatar` walks between the desk, café and sofa when idle.
- `Camera` framing is persisted.

Seat indexes come from `allocate()` and are persisted in `localStorage` (`orca-office:*` keys), so existing sessions keep their desks when others join. Server types (`Packet`, `Person`, `Inventory`) are imported directly by the client from `server/*.ts`.

**Assets.** `assets/kit-office` is a Polyfork kit (`KIT.md`, `API.md`, `LAYOUT.json`, `PARTS.json`, `LICENSE.txt`/`CREDITS.txt`). Models are loaded by name with `useGLTF('/kit/<name>.glb')`. `assets/kit-modern-restaurant-cafe` exists but is not served or used yet.

## Specs

OpenSpec is used (`openspec/`). The current behavior contracts are in `openspec/specs/office-presence/spec.md` (rooms, seating, activity, turn notifications, interrupted inventory) and `openspec/specs/workstation-access/spec.md` (station selection, continuing the conversation, terminal screens). The original design is archived in `openspec/changes/archive/2026-12-18-add-virtual-orca-office/design.md`. README also records the measured polling cadence: a full inventory takes about 2–3 s, plus a 2 s pause between rounds.

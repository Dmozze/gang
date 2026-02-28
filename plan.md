# Plan: The Gang — Web Application + Docker

## Context
The Gang is a cooperative poker card game currently implemented as a CLI app. The goal is to convert it into a web application with real-time multiplayer (backend + frontend), packaged in Docker for VPS hosting.

The existing pure game logic (`types.ts`, `deck.ts`, `hand-evaluator.ts`, `game.ts` — ~500 lines) is fully reusable. Only the CLI entry point (`index.ts`) needs to be replaced.

## Architecture

- **Backend:** Express.js + Socket.IO (real-time multiplayer via WebSocket)
- **Frontend:** Vanilla HTML/CSS/JS (no build step, served as static files by Express)
- **Docker:** Multi-stage Dockerfile + docker-compose.yml
- **State:** In-memory (no database needed — games are ephemeral)

## File Structure

```
src/
  types.ts              # (existing, keep)
  deck.ts               # (existing, keep)
  hand-evaluator.ts     # (existing, keep)
  game.ts               # (existing, keep)
  protocol.ts           # NEW — WebSocket event names & payload types
  server/
    index.ts            # NEW — Express + Socket.IO bootstrap
    room-manager.ts     # NEW — Room creation/lookup/cleanup
    room.ts             # NEW — Room class with game state machine
    socket-handlers.ts  # NEW — Socket.IO event handlers
  public/
    index.html          # NEW — SPA with all screens
    css/style.css       # NEW — Full styling (cards, chips, responsive)
    js/app.js           # NEW — Main controller + socket events
    js/game-ui.js       # NEW — Card/chip rendering
    js/lobby-ui.js      # NEW — Lobby screen
Dockerfile              # NEW
docker-compose.yml      # NEW
.dockerignore           # NEW
```

## Backend Design

**Room system:** Players create/join rooms via 4-letter codes. Room class wraps existing `game.ts` functions and drives a state machine:
- `lobby` → `chip_selection` (round 0–3) → `showdown` → `heist_result` → next heist or `game_over`

**Security:** Server never sends other players' hole cards. Only `HOLE_CARDS` event carries private data (per-socket).

**Key Socket.IO events:**
- Client→Server: `room:create`, `room:join`, `room:start`, `game:selectChip`, `game:confirmChips`, `game:readyNext`
- Server→Client: `room:created`, `game:holeCards`, `game:roundStarted`, `game:chipUpdated`, `game:showdownReveal`, `game:heistResult`, `game:gameOver`

## Frontend Design

6 screens: Home → Lobby → Game → Showdown → Result → Game Over

**Visual assets:** Download card images, poker table background, and chip images from free sources (OpenGameArt / SVG poker assets). Cards as PNG/SVG sprites, chips as colored SVG icons, green felt table background.

```
src/public/
  img/
    table-bg.jpg        # Green felt poker table background
    cards/              # 52 card face images + card back
    chips/              # Chip images (white, yellow, orange, red)
    logo.png            # Game logo
```

Rich visual design: poker table background, realistic card faces, colored chip icons. Russian UI.

## Docker Setup

Multi-stage build: Stage 1 compiles TypeScript, Stage 2 runs production Node.js.

```yaml
# docker-compose.yml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    restart: unless-stopped
```

## Dependencies

- `express` + `@types/express`
- `socket.io` (auto-serves client library)

## Implementation Order

1. Update package.json, tsconfig.json
2. Create `src/protocol.ts`
3. Create `src/server/` (index.ts, room-manager.ts, room.ts, socket-handlers.ts)
4. Create `src/public/` (index.html, css/style.css, js/app.js, js/game-ui.js, js/lobby-ui.js)
5. Create Dockerfile, docker-compose.yml, .dockerignore
6. Build & test locally
7. Commit & push

## Verification

1. `npm run build` compiles without errors
2. `npm start` → open http://localhost:3000 → home screen loads
3. Create a room → get room code
4. Open second browser tab → join with room code
5. Start game → both players see hole cards, community cards
6. Select chips → see real-time updates across tabs
7. Complete showdown → heist success/fail
8. `docker compose up --build` → same game works on port 3000
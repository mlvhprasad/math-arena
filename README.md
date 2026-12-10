# Operand Arena

A real-time, two-player arithmetic battle game built with JavaScript, Node.js and WebSockets.

## Implemented in this MVP

- Create a six-character room code and join with a second player.
- Two-player lobby with ready state.
- Server-generated arithmetic rounds.
- Interactive expression builder using `+`, `-`, `*`, `/`.
- Server-side expression validation; every card must be used exactly once.
- First to three round wins.
- Disconnect handling and room reset when a player leaves.
- Automated tests using Node's built-in test runner.

## Requirements

- Node.js 20.19+ or a compatible current LTS release.
- npm.

## Run locally

From the project root:

```powershell
npm.cmd install
npm.cmd test
npm.cmd run dev
```

Open `http://127.0.0.1:5173` in two browser windows (or one normal window and one private window). Use different display names, create a room in one window, and join using the room code in the other.

The WebSocket server listens on `ws://127.0.0.1:3001/ws`; its health endpoint is `http://127.0.0.1:3001/health`.

## Current scope and honest limitations

This is a working local multiplayer MVP. Room state is in memory, so rooms disappear when the server restarts. Supabase browser client setup, database schema and a PowerSync schema foundation are included, but production authentication, match persistence and a deployed PowerSync sync service are not yet wired into the game flow. Do not describe those integrations as completed until they are implemented and tested.

## Supabase and PowerSync

- `database/schema.sql` defines the initial PostgreSQL tables and read policies.
- `client/src/auth.js` enables optional Supabase client initialization when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured. Guest play does not require them.
- `powersync/schema.js` defines the local data schema foundation. A PowerSync Service and backend connector are required before sync can run.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in browser code or any `VITE_*` variable.

## Tests

```powershell
npm.cmd test
```

Tests cover round generation, expression validation, public state, room lifecycle and WebSocket input errors.

## Inspiration

This project was independently implemented as a learning project, with the public Operand Arena project used as inspiration. Review the original repository's license before reusing any of its code or assets.

## Game modes

- **Multiplayer:** Create or join a room and play against another person using the existing room flow.
- **Solo Time Trial:** Play without an opponent or bot. Choose Normal (60 seconds per question) or Tough (75 seconds per question), solve 10 puzzles, and earn 10 points for each correct answer. The result screen shows your score, correct answers, and timeouts. Tough mode uses a larger number range.

The Solo Time Trial runs entirely in the browser and does not require a second player or a WebSocket room. Its countdown uses a deadline timestamp so re-rendering the interface does not reset the clock.

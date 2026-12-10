# Architecture

## Current MVP

- **Vite + vanilla JavaScript** renders the browser client.
- **Node.js HTTP server + `ws`** provides the WebSocket endpoint at `/ws`.
- **Game engine** generates rounds and validates expression trees independently of the transport layer.
- **Room manager** owns room membership, readiness, score and match lifecycle in memory.
- **Browser clients** send intent; the server owns room state and validates every submitted expression.

## WebSocket flow

1. A client connects to `/ws`.
2. It sends `create` or `join`.
3. The server assigns a player ID and room membership.
4. Both players send `ready: true`; the server creates a round.
5. A player submits an expression AST.
6. The server validates card use and arithmetic, updates score and broadcasts the public room state.

## Planned production hardening

- Persist profiles and finished matches in Supabase PostgreSQL.
- Add authenticated identity binding and rate limits.
- Configure PowerSync with a deployed sync service and backend connector for offline-first match history.
- Add reconnect/resume tokens and distributed room state before horizontal scaling.

Live gameplay is intentionally carried over WebSockets; PowerSync should synchronize durable application data, not replace the low-latency game event channel.

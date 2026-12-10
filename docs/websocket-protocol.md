# WebSocket protocol

Connect to `ws://127.0.0.1:3001/ws`. Messages are JSON objects.

## Client messages

- `{ "type": "create", "name": "Player" }`
- `{ "type": "join", "name": "Player", "code": "ABC234" }`
- `{ "type": "ready", "ready": true }`
- `{ "type": "submit", "expression": { ...AST } }`
- `{ "type": "leave" }`

## Server messages

- `created` / `joined`: assigned `playerId` and public room snapshot.
- `room`: updated public room snapshot.
- `solution-result`: validation result for the submitting player.
- `left`: confirmation that this connection left its room.
- `error`: a human-readable request error.

## Expression AST

Card leaf:
`{ "type": "card", "cardId": "card-1" }`

Operation:
`{ "type": "operation", "operator": "+", "left": { ... }, "right": { ... } }`

Allowed operators are `+`, `-`, `*`, `/`. The server verifies that every round card is used exactly once.

import { RoomManager } from "../game/room-manager.js";

export const roomManager = new RoomManager();

function send(socket, message) {
  if (socket.readyState === 1) socket.send(JSON.stringify(message));
}

function broadcastRoom(wss, room) {
  if (!room) return;
  const payload = JSON.stringify({ type: "room", room });
  for (const client of wss.clients) {
    if (client.readyState === 1 && client.roomCode === room.code) client.send(payload);
  }
}

function fail(socket, error) {
  send(socket, { type: "error", message: error instanceof Error ? error.message : "Request failed." });
}

export function handleMessage({ wss, socket, raw }) {
  let message;
  try {
    message = JSON.parse(raw.toString());
  } catch {
    fail(socket, new Error("Message must be valid JSON."));
    return;
  }
  if (!message || typeof message.type !== "string") {
    fail(socket, new Error("Message type is required."));
    return;
  }

  try {
    switch (message.type) {
      case "create": {
        const created = roomManager.createRoom({ name: message.name });
        socket.playerId = created.playerId;
        socket.roomCode = created.room.code;
        send(socket, { type: "created", ...created });
        break;
      }
      case "join": {
        const joined = roomManager.joinRoom({ code: message.code, name: message.name });
        socket.playerId = joined.playerId;
        socket.roomCode = joined.room.code;
        send(socket, { type: "joined", ...joined });
        broadcastRoom(wss, joined.room);
        break;
      }
      case "ready": {
        requireRoomSocket(socket);
        const room = roomManager.setReady({
          code: socket.roomCode,
          playerId: socket.playerId,
          ready: message.ready
        });
        broadcastRoom(wss, room);
        break;
      }
      case "submit": {
        requireRoomSocket(socket);
        const submission = roomManager.submitSolution({
          code: socket.roomCode,
          playerId: socket.playerId,
          expression: message.expression
        });
        send(socket, { type: "solution-result", result: submission.result });
        broadcastRoom(wss, submission.room);
        break;
      }
      case "leave": {
        leaveRoom({ wss, socket });
        send(socket, { type: "left" });
        break;
      }
      default:
        throw new Error("Unknown message type.");
    }
  } catch (error) {
    fail(socket, error);
  }
}

function requireRoomSocket(socket) {
  if (!socket.playerId || !socket.roomCode) throw new Error("Join a room first.");
}

export function leaveRoom({ wss, socket }) {
  if (!socket.roomCode || !socket.playerId) return;
  const code = socket.roomCode;
  const room = roomManager.removePlayer({ code, playerId: socket.playerId });
  socket.roomCode = null;
  socket.playerId = null;
  broadcastRoom(wss, room);
}

export function handleDisconnect({ wss, socket }) {
  leaveRoom({ wss, socket });
}

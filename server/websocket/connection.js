import { randomUUID } from "node:crypto";
import { WebSocketServer } from "ws";
import { handleMessage, handleDisconnect } from "./events.js";

export function attachWebSocketServer(server) {
  const wss = new WebSocketServer({
    server,
    path: "/ws",
    maxPayload: 64 * 1024
  });

  wss.on("connection", (socket) => {
    socket.connectionId = randomUUID();
    socket.isAlive = true;

    socket.on("pong", () => { socket.isAlive = true; });
    socket.on("message", (raw) => handleMessage({ wss, socket, raw }));
    socket.on("close", () => handleDisconnect({ wss, socket }));
    socket.on("error", () => handleDisconnect({ wss, socket }));
  });

  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, 30000);

  wss.on("close", () => clearInterval(heartbeat));
  return wss;
}

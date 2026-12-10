export const WS_URL = import.meta.env.VITE_WS_URL || "ws://127.0.0.1:3001/ws";

export function createSocket(onMessage, onStatus) {
  const socket = new WebSocket(WS_URL);

  socket.addEventListener("open", () => onStatus?.("connected"));
  socket.addEventListener("close", () => onStatus?.("disconnected"));
  socket.addEventListener("error", () => onStatus?.("error"));
  socket.addEventListener("message", (event) => {
    try {
      onMessage?.(JSON.parse(event.data));
    } catch {
      onStatus?.("bad-message");
    }
  });

  return {
    socket,
    send(type, payload = {}) {
      if (socket.readyState !== WebSocket.OPEN) {
        onStatus?.("disconnected");
        return false;
      }
      socket.send(JSON.stringify({ type, ...payload }));
      return true;
    }
  };
}

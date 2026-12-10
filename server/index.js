import { createServer } from "node:http";
import { attachWebSocketServer } from "./websocket/connection.js";

const port = Number(process.env.PORT || 3001);
const server = createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ status: "ok", service: "operand-arena-server" }));
    return;
  }
  response.writeHead(404, { "content-type": "application/json" });
  response.end(JSON.stringify({ error: "Not found" }));
});

attachWebSocketServer(server);

server.listen(port, "127.0.0.1", () => {
  console.log(`Operand Arena WebSocket server listening on ws://127.0.0.1:${port}/ws`);
});

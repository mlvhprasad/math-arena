import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { handleMessage } from "../server/websocket/events.js";

class FakeSocket extends EventEmitter {
  constructor() { super(); this.readyState = 1; this.sent = []; }
  send(data) { this.sent.push(JSON.parse(data)); }
}

test("returns a structured error for malformed JSON", () => {
  const socket = new FakeSocket();
  handleMessage({ wss: { clients: new Set([socket]) }, socket, raw: "{" });
  assert.equal(socket.sent[0].type, "error");
});

test("returns an error for an unknown message type", () => {
  const socket = new FakeSocket();
  handleMessage({ wss: { clients: new Set([socket]) }, socket, raw: JSON.stringify({ type: "mystery" }) });
  assert.equal(socket.sent[0].type, "error");
});

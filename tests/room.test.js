import test from "node:test";
import assert from "node:assert/strict";
import { RoomManager } from "../server/game/room-manager.js";

function setup() {
  let codeIndex = 0;
  const manager = new RoomManager({ codeGenerator: () => `ROOM${String(++codeIndex).padStart(2, "0")}` });
  const created = manager.createRoom({ name: "Host" });
  const joined = manager.joinRoom({ code: created.room.code, name: "Guest" });
  return { manager, created, joined };
}

test("creates a waiting room with a host", () => {
  const manager = new RoomManager({ codeGenerator: () => "ABC234" });
  const { room, playerId } = manager.createRoom({ name: "Host" });
  assert.equal(room.code, "ABC234");
  assert.equal(room.players[0].id, playerId);
  assert.equal(room.status, "waiting");
});

test("allows a second player to join but rejects a third", () => {
  const { manager, created } = setup();
  assert.throws(() => manager.joinRoom({ code: created.room.code, name: "Third" }), /full/i);
});

test("rejects unknown room codes", () => {
  const manager = new RoomManager();
  assert.throws(() => manager.joinRoom({ code: "NOPE22", name: "Guest" }), /not found/i);
});

test("starts a round only after both players are ready", () => {
  const { manager, created, joined } = setup();
  let room = manager.setReady({ code: created.room.code, playerId: created.playerId, ready: true });
  assert.equal(room.status, "waiting");
  room = manager.setReady({ code: created.room.code, playerId: joined.playerId, ready: true });
  assert.equal(room.status, "playing");
  assert.ok(room.round);
});

test("rejects actions from non-members", () => {
  const { manager, created } = setup();
  assert.throws(() => manager.setReady({ code: created.room.code, playerId: "intruder", ready: true }), /not a member/i);
});

test("removes an empty room after its final player leaves", () => {
  const manager = new RoomManager({ codeGenerator: () => "ABC234" });
  const { playerId, room } = manager.createRoom({ name: "Host" });
  manager.removePlayer({ code: room.code, playerId });
  assert.equal(manager.getPublicRoom(room.code), null);
});

test("resets remaining player to waiting state after opponent leaves", () => {
  const { manager, created, joined } = setup();
  manager.setReady({ code: created.room.code, playerId: created.playerId, ready: true });
  manager.setReady({ code: created.room.code, playerId: joined.playerId, ready: true });
  const room = manager.removePlayer({ code: created.room.code, playerId: joined.playerId });
  assert.equal(room.status, "waiting");
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].ready, false);
});

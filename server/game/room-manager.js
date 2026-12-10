import { randomInt, randomUUID } from "node:crypto";
import { createRound, getPublicRound, checkSolution } from "./engine.js";

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 6;
const MAX_PLAYERS = 2;
const ROUNDS_TO_WIN = 3;

function makeRoomCode() {
  return Array.from({ length: ROOM_CODE_LENGTH }, () =>
    ROOM_ALPHABET[randomInt(0, ROOM_ALPHABET.length)]
  ).join("");
}

export class RoomManager {
  constructor({ codeGenerator = makeRoomCode } = {}) {
    this.rooms = new Map();
    this.codeGenerator = codeGenerator;
  }

  createRoom({ name }) {
    const player = this.#makePlayer(name);
    let code;
    do {
      code = this.codeGenerator();
    } while (this.rooms.has(code));

    const room = {
      code,
      hostId: player.id,
      players: [player],
      scores: { [player.id]: 0 },
      status: "waiting",
      roundNumber: 0,
      round: null,
      winnerId: null,
      winnerName: null,
      createdAt: Date.now()
    };
    this.rooms.set(code, room);
    return { playerId: player.id, room: this.getPublicRoom(code) };
  }

  joinRoom({ code, name }) {
    const normalizedCode = String(code || "").trim().toUpperCase();
    const room = this.rooms.get(normalizedCode);
    if (!room) throw new Error("Room not found. Check the code and try again.");
    if (room.status !== "waiting") throw new Error("This room is no longer accepting players.");
    if (room.players.length >= MAX_PLAYERS) throw new Error("This room is full.");

    const player = this.#makePlayer(name);
    room.players.push(player);
    room.scores[player.id] = 0;
    return { playerId: player.id, room: this.getPublicRoom(normalizedCode) };
  }

  setReady({ code, playerId, ready }) {
    const room = this.#requireRoom(code);
    const player = this.#requirePlayer(room, playerId);
    if (room.status !== "waiting") throw new Error("The room is not waiting for players.");
    player.ready = Boolean(ready);

    if (room.players.length === MAX_PLAYERS && room.players.every((item) => item.ready)) {
      room.status = "playing";
      room.roundNumber = 1;
      room.round = createRound();
    }
    return this.getPublicRoom(room.code);
  }

  submitSolution({ code, playerId, expression }) {
    const room = this.#requireRoom(code);
    this.#requirePlayer(room, playerId);
    if (room.status !== "playing" || !room.round) throw new Error("There is no active round.");
    const result = checkSolution(room.round, expression);
    if (!result.valid) return { result, room: this.getPublicRoom(room.code) };

    room.round.status = "finished";
    room.scores[playerId] += 1;
    if (room.scores[playerId] >= ROUNDS_TO_WIN) {
      room.status = "finished";
      room.winnerId = playerId;
      room.winnerName = room.players.find((p) => p.id === playerId)?.name ?? "Player";
    } else {
      room.roundNumber += 1;
      room.round = createRound();
    }
    return { result, room: this.getPublicRoom(room.code) };
  }

  removePlayer({ code, playerId }) {
    const room = this.rooms.get(String(code || "").toUpperCase());
    if (!room) return null;
    room.players = room.players.filter((player) => player.id !== playerId);
    delete room.scores[playerId];

    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return null;
    }

    if (room.status !== "finished") {
      room.status = "waiting";
      room.round = null;
      room.roundNumber = 0;
      for (const player of room.players) player.ready = false;
      room.hostId = room.players[0].id;
    }
    return this.getPublicRoom(room.code);
  }

  getPublicRoom(code) {
    const room = this.rooms.get(String(code || "").toUpperCase());
    if (!room) return null;
    return {
      code: room.code,
      hostId: room.hostId,
      players: room.players.map(({ id, name, ready }) => ({ id, name, ready })),
      scores: { ...room.scores },
      status: room.status,
      roundNumber: room.roundNumber,
      round: room.round ? getPublicRound(room.round) : null,
      winnerId: room.winnerId,
      winnerName: room.winnerName
    };
  }

  #makePlayer(name) {
    const cleanName = String(name || "").trim();
    if (!cleanName || cleanName.length > 20) {
      throw new Error("Display name must contain 1–20 characters.");
    }
    return { id: randomUUID(), name: cleanName, ready: false };
  }

  #requireRoom(code) {
    const room = this.rooms.get(String(code || "").toUpperCase());
    if (!room) throw new Error("Room not found.");
    return room;
  }

  #requirePlayer(room, playerId) {
    const player = room.players.find((item) => item.id === playerId);
    if (!player) throw new Error("You are not a member of this room.");
    return player;
  }
}

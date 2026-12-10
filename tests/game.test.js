import test from "node:test";
import assert from "node:assert/strict";
import { createRound, checkSolution, getPublicRound } from "../server/game/engine.js";

test("creates a round with four unique cards and a target", () => {
  const round = createRound();
  assert.equal(round.cards.length, 4);
  assert.equal(new Set(round.cards.map((card) => card.id)).size, 4);
  assert.ok(round.cards.every((card) => Number.isInteger(card.value) && card.value >= 1 && card.value <= 9));
  assert.ok(Number.isFinite(round.target));
});

test("generated solution reaches target and uses all cards", () => {
  const round = createRound();
  const result = checkSolution(round, round.solution);
  assert.equal(result.valid, true);
  assert.ok(Math.abs(result.result - round.target) < 1e-9);
});

test("public round does not reveal server solution", () => {
  const round = createRound();
  assert.equal(getPublicRound(round).solution, undefined);
});

test("rejects an expression that omits cards", () => {
  const round = createRound();
  const expression = {
    type: "operation", operator: "+",
    left: { type: "card", cardId: "card-1" },
    right: { type: "card", cardId: "card-2" }
  };
  assert.equal(checkSolution(round, expression).valid, false);
});

test("rejects duplicate card usage", () => {
  const round = createRound();
  const expression = {
    type: "operation", operator: "+",
    left: { type: "card", cardId: "card-1" },
    right: { type: "card", cardId: "card-1" }
  };
  assert.equal(checkSolution(round, expression).valid, false);
});

test("rejects inactive rounds", () => {
  const round = createRound();
  round.status = "finished";
  assert.equal(checkSolution(round, round.solution).valid, false);
});

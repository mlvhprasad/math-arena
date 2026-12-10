import { randomUUID, randomInt } from "node:crypto";
import { validateSolution } from "./validation.js";

const OPERATORS = ["+", "-", "*"];

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function calculate(left, operator, right) {
  switch (operator) {
    case "+": return left + right;
    case "-": return left - right;
    case "*": return left * right;
    case "/": return left / right;
    default: throw new Error("Unsupported operator.");
  }
}

function buildGeneratedExpression(cards) {
  let nodes = shuffle(cards.map((card) => ({
    type: "card",
    cardId: card.id,
    value: card.value
  })));

  while (nodes.length > 1) {
    const left = nodes.shift();
    const right = nodes.shift();
    const operators = [...OPERATORS];
    if (right.value !== 0 && Number.isInteger(left.value / right.value)) operators.push("/");
    const operator = operators[randomInt(0, operators.length)];
    const value = calculate(left.value, operator, right.value);
    nodes.push({
      type: "operation",
      operator,
      left: left.type === "card"
        ? { type: "card", cardId: left.cardId }
        : { type: "operation", operator: left.operator, left: left.left, right: left.right },
      right: right.type === "card"
        ? { type: "card", cardId: right.cardId }
        : { type: "operation", operator: right.operator, left: right.left, right: right.right },
      value
    });
  }
  return nodes[0];
}

export function createRound() {
  const cards = Array.from({ length: 4 }, (_, index) => ({
    id: `card-${index + 1}`,
    value: randomInt(1, 10)
  }));
  const generated = buildGeneratedExpression(cards);
  return {
    id: randomUUID(),
    cards,
    target: generated.value,
    solution: {
      type: generated.type,
      operator: generated.operator,
      left: generated.left,
      right: generated.right
    },
    status: "active"
  };
}

export function getPublicRound(round) {
  return {
    id: round.id,
    cards: round.cards.map(({ id, value }) => ({ id, value })),
    target: round.target,
    status: round.status
  };
}

export function checkSolution(round, expression) {
  if (!round || round.status !== "active") {
    return { valid: false, reason: "This round is not active." };
  }
  return validateSolution({ cards: round.cards, target: round.target, expression });
}

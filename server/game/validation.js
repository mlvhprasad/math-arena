export const ALLOWED_OPERATORS = new Set(["+", "-", "*", "/"]);
export const TARGET_TOLERANCE = 1e-9;
export const MAX_EXPRESSION_DEPTH = 32;

function invalid(reason) {
  return { valid: false, reason };
}

function evaluateNode(node, cardsById, usedCards, depth = 0) {
  if (depth > MAX_EXPRESSION_DEPTH) throw new Error("Expression is too deeply nested.");
  if (!node || typeof node !== "object" || Array.isArray(node)) {
    throw new Error("Expression contains an invalid node.");
  }

  if (node.type === "card") {
    if (typeof node.cardId !== "string") throw new Error("Card reference is invalid.");
    const card = cardsById.get(node.cardId);
    if (!card) throw new Error("Expression contains an unknown card.");
    if (usedCards.has(node.cardId)) throw new Error("A card cannot be used more than once.");
    usedCards.add(node.cardId);
    return card.value;
  }

  if (node.type !== "operation" || !ALLOWED_OPERATORS.has(node.operator)) {
    throw new Error("Expression contains an unsupported operation.");
  }

  const left = evaluateNode(node.left, cardsById, usedCards, depth + 1);
  const right = evaluateNode(node.right, cardsById, usedCards, depth + 1);
  if (node.operator === "/" && Math.abs(right) < Number.EPSILON) {
    throw new Error("Division by zero is not allowed.");
  }

  let result;
  switch (node.operator) {
    case "+": result = left + right; break;
    case "-": result = left - right; break;
    case "*": result = left * right; break;
    case "/": result = left / right; break;
  }
  if (!Number.isFinite(result)) throw new Error("Expression result is not finite.");
  return result;
}

export function validateSolution({ cards, target, expression }) {
  if (!Array.isArray(cards) || cards.length === 0) return invalid("Round has no cards.");
  if (!Number.isFinite(target)) return invalid("Target is invalid.");

  const cardsById = new Map();
  for (const card of cards) {
    if (!card || typeof card.id !== "string" || !Number.isFinite(card.value)) {
      return invalid("Round contains an invalid card.");
    }
    if (cardsById.has(card.id)) return invalid("Round contains duplicate card IDs.");
    cardsById.set(card.id, card);
  }

  try {
    const usedCards = new Set();
    const result = evaluateNode(expression, cardsById, usedCards);
    if (usedCards.size !== cards.length) {
      return invalid("Every card must be used exactly once.");
    }
    if (Math.abs(result - target) > TARGET_TOLERANCE) {
      return { valid: false, result, reason: "The expression does not reach the target." };
    }
    return { valid: true, result, reason: null };
  } catch (error) {
    return invalid(error.message);
  }
}

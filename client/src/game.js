export function createExpressionBuilder(cards) {
  return cards.map((card) => ({
    id: card.id,
    label: String(card.value),
    node: { type: "card", cardId: card.id }
  }));
}

export function combineNodes(nodes, selectedIds, operator) {
  if (selectedIds.length !== 2) {
    throw new Error("Select exactly two cards or expressions first.");
  }
  const [firstId, secondId] = selectedIds;
  if (firstId === secondId) throw new Error("Select two different items.");

  const firstIndex = nodes.findIndex((item) => item.id === firstId);
  const secondIndex = nodes.findIndex((item) => item.id === secondId);
  if (firstIndex < 0 || secondIndex < 0) throw new Error("Selection is no longer available.");

  const left = nodes[firstIndex];
  const right = nodes[secondIndex];
  const expression = {
    type: "operation",
    operator,
    left: left.node,
    right: right.node
  };
  const next = nodes.filter((item) => item.id !== firstId && item.id !== secondId);
  next.push({
    id: `expr-${crypto.randomUUID()}`,
    label: `(${left.label} ${operator} ${right.label})`,
    node: expression
  });
  return next;
}

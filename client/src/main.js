import "./style.css";
import { createSocket } from "./api.js";
import { createExpressionBuilder, combineNodes } from "./game.js";

const app = document.querySelector("#app");
const state = {
  connection: "connecting",
  socket: null,
  room: null,
  playerId: null,
  playerName: localStorage.getItem("operand-player-name") || "",
  selected: [],
  expressionItems: [],
  history: [],
  error: "",
  info: "",
  solo: null,
  soloTimer: null
};

function snapshotItems(items) {
  return items.map((item) => ({ ...item }));
}

function resetBuilder(items = []) {
  state.expressionItems = items;
  state.selected = [];
  state.history = [];
}

function canUndo() {
  if (state.history.length === 0) return false;
  if (state.solo) return !state.solo.answered && !state.solo.finished;
  return state.room?.status === "playing";
}

function undoLastMove() {
  if (!canUndo()) return;
  state.expressionItems = state.history.pop();
  state.selected = [];
  state.error = "";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function send(type, payload = {}) {
  if (!state.socket?.send(type, payload)) {
    state.error = "Not connected to the game server. Check that the server is running.";
    render();
  }
}

function connect() {
  const client = createSocket(handleMessage, (status) => {
    state.connection = status;
    render();
  });
  state.socket = client;
}

function handleMessage(message) {
  if (message.type === "error") {
    state.error = message.message || "Something went wrong.";
  } else if (message.type === "created" || message.type === "joined") {
    state.playerId = message.playerId;
    state.room = message.room;
    state.error = "";
    state.info = message.type === "created" ? "Room created. Share the code with your opponent." : "You joined the room.";
  } else if (message.type === "room") {
    const previousRoundId = state.room?.round?.id;
    state.room = message.room;
    if (state.room?.round?.id !== previousRoundId) {
      resetBuilder(state.room?.round
        ? createExpressionBuilder(state.room.round.cards)
        : []);
    }
    state.error = "";
  } else if (message.type === "solution-result") {
    state.info = message.result?.valid ? "Correct solution!" : (message.result?.reason || "That solution is not correct.");
    if (!message.result?.valid) state.error = state.info;
  } else if (message.type === "left") {
    state.room = null;
    state.playerId = null;
    resetBuilder();
  }
  render();
}

function playerName() {
  const name = document.querySelector("#player-name")?.value.trim() || state.playerName.trim();
  if (!name) {
    state.error = "Enter a display name first.";
    render();
    return null;
  }
  if (name.length > 20) {
    state.error = "Display name must be 20 characters or fewer.";
    render();
    return null;
  }
  state.playerName = name;
  localStorage.setItem("operand-player-name", name);
  return name;
}

function createSoloRound(difficulty = "normal") {
  const cards = Array.from({ length: 4 }, (_, index) => ({ id: `solo-card-${index + 1}`, value: difficulty === "tough" ? Math.floor(Math.random() * 14) + 2 : Math.floor(Math.random() * 9) + 1 }));
  let nodes = cards.map((card) => ({ type: "card", cardId: card.id, value: card.value }));
  while (nodes.length > 1) {
    const leftIndex = Math.floor(Math.random() * nodes.length);
    const [left] = nodes.splice(leftIndex, 1);
    const rightIndex = Math.floor(Math.random() * nodes.length);
    const [right] = nodes.splice(rightIndex, 1);
    const operators = ["+", "-", "*"];
    if (right.value !== 0 && Number.isInteger(left.value / right.value)) operators.push("/");
    const operator = operators[Math.floor(Math.random() * operators.length)];
    const value = operator === "+" ? left.value + right.value : operator === "-" ? left.value - right.value : operator === "*" ? left.value * right.value : left.value / right.value;
    const toNode = (node) => node.type === "card" ? { type: "card", cardId: node.cardId } : { type: "operation", operator: node.operator, left: node.left, right: node.right };
    nodes.push({ type: "operation", operator, left: toNode(left), right: toNode(right), value });
  }
  return { id: crypto.randomUUID(), cards, target: nodes[0].value };
}

function stopSoloTimer() {
  if (state.soloTimer) clearInterval(state.soloTimer);
  state.soloTimer = null;
}

function startSolo(difficulty) {
  stopSoloTimer();
  const seconds = difficulty === "tough" ? 75 : 60;
  state.solo = { difficulty, seconds, deadline: Date.now() + seconds * 1000, question: 1, total: 10, score: 0, correct: 0, timedOut: 0, finished: false, answered: false, round: createSoloRound(difficulty) };
  resetBuilder(createExpressionBuilder(state.solo.round.cards));
  state.error = "";
  state.info = "Solo Time Trial started. Beat the clock!";
  state.soloTimer = setInterval(() => {
    if (!state.solo || state.solo.finished || state.solo.answered) return;
    const remaining = Math.max(0, Math.ceil((state.solo.deadline - Date.now()) / 1000));
    if (remaining <= 0) {
      state.solo.answered = true;
      state.solo.timedOut += 1;
      state.info = "Time's up! The question was not completed.";
      stopSoloTimer();
    }
    render();
  }, 250);
  render();
}

function evaluateSoloNode(node, cards) {
  if (node.type === "card") return cards.find((card) => card.id === node.cardId)?.value;
  const left = evaluateSoloNode(node.left, cards);
  const right = evaluateSoloNode(node.right, cards);
  if (node.operator === "+") return left + right;
  if (node.operator === "-") return left - right;
  if (node.operator === "*") return left * right;
  if (right === 0) throw new Error("Division by zero is not allowed.");
  return left / right;
}

function submitSolo() {
  if (!state.solo || state.solo.answered || state.solo.finished || state.expressionItems.length !== 1) return;
  const result = evaluateSoloNode(state.expressionItems[0].node, state.solo.round.cards);
  const valid = Math.abs(result - state.solo.round.target) <= 1e-9;
  state.solo.answered = true;
  if (valid) {
    state.solo.correct += 1;
    state.solo.score += 10;
    state.info = "Correct! +10 points. Ready for the next question?";
  } else {
    state.info = `Not quite. Your expression equals ${Number(result.toFixed(4))}. Target: ${state.solo.round.target}.`;
  }
  stopSoloTimer();
  render();
}

function nextSoloQuestion() {
  if (!state.solo) return;
  if (state.solo.question >= state.solo.total) {
    state.solo.finished = true;
    stopSoloTimer();
    render();
    return;
  }
  state.solo.question += 1;
  state.solo.round = createSoloRound(state.solo.difficulty);
  state.solo.deadline = Date.now() + state.solo.seconds * 1000;
  state.solo.answered = false;
  resetBuilder(createExpressionBuilder(state.solo.round.cards));
  state.info = "New question. The clock is running!";
  state.soloTimer = setInterval(() => {
    if (!state.solo || state.solo.finished || state.solo.answered) return;
    if (Date.now() >= state.solo.deadline) {
      state.solo.answered = true;
      state.solo.timedOut += 1;
      state.info = "Time's up! The question was not completed.";
      stopSoloTimer();
    }
    render();
  }, 250);
  render();
}

function renderSolo() {
  const solo = state.solo;
  if (solo.finished) return `
    <div class="winner"><div class="eyebrow">TIME TRIAL COMPLETE</div><h2>Your result</h2>
      <div class="solo-results"><strong>${solo.score}</strong><span>POINTS</span><p>${solo.correct} / ${solo.total} correct · ${solo.timedOut} timed out</p></div>
      <button class="primary" data-action="solo-again">Play again</button>
      <button class="secondary" data-action="solo-lobby">Back to modes</button>
    </div>`;
  const remaining = Math.max(0, Math.ceil((solo.deadline - Date.now()) / 1000));
  const items = state.expressionItems.map((item) => `<button class="expression-item ${state.selected.includes(item.id) ? "selected" : ""}" data-item="${escapeHtml(item.id)}">${escapeHtml(item.label)}</button>`).join("");
  return `
    <div class="solo-topline"><div><span>QUESTION</span><strong>${solo.question} / ${solo.total}</strong></div><div class="solo-clock ${remaining <= 10 ? "urgent" : ""}"><span>TIME LEFT</span><strong>${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}</strong></div><div><span>SCORE</span><strong>${solo.score}</strong></div></div>
    <div class="battle-meta"><div><span>DIFFICULTY</span><strong>${solo.difficulty.toUpperCase()}</strong></div><div><span>TARGET</span><strong class="target">${Number(solo.round.target.toFixed(4))}</strong></div></div>
    <div class="cards-row">${solo.round.cards.map(card => `<div class="number-card">${card.value}</div>`).join("")}</div>
    <p class="instruction">Combine every card exactly once to reach the target before time runs out.</p>
    <div class="expression-area">${items || '<span class="hint">No expressions left.</span>'}</div>
    <div class="operators">${["+", "-", "*", "/"].map(op => `<button class="operator" data-op="${op}" ${state.selected.length !== 2 || solo.answered ? "disabled" : ""}>${op}</button>`).join("")}</div>
    <div class="builder-footer"><span class="hint">${state.expressionItems.length} expression item(s) remaining</span><div class="builder-actions"><button class="undo" data-action="solo-undo" ${canUndo() ? "" : "disabled"}>Undo</button><button class="primary" data-action="solo-submit" ${state.expressionItems.length === 1 && !solo.answered ? "" : "disabled"}>Submit answer</button></div></div>
    ${solo.answered ? `<button class="primary wide" data-action="solo-next">${solo.question === solo.total ? "View results" : "Next question"}</button>` : ""}
    <p class="hint">No opponent. No bot. Just you versus the clock.</p>`;
}

function renderLobby() {
  return `
    <section class="hero">
      <div class="eyebrow">REAL-TIME MULTIPLAYER · SKILL + SPEED</div>
      <h1>OPERAND <span>ARENA</span></h1>
      <p class="subtitle">Build the expression. Hit the target. Beat your opponent.</p>
    </section>
    <section class="panel lobby">
      <label for="player-name">Your display name</label>
      <input id="player-name" maxlength="20" placeholder="e.g. Prasad" value="${escapeHtml(state.playerName)}" />
      <div class="lobby-actions">
        <button class="primary" data-action="create">Create room</button>
        <div class="join-row">
          <input id="room-code" maxlength="6" placeholder="ROOM CODE" autocomplete="off" />
          <button class="secondary" data-action="join">Join room</button>
        </div>
      </div>
      <p class="hint">Two players per room · First to 3 round wins</p>
      <div class="mode-divider"><span>OR PLAY SOLO</span></div>
      <div class="solo-mode-actions"><button class="secondary" data-action="solo-normal">Solo · Normal (1:00)</button><button class="secondary" data-action="solo-tough">Solo · Tough (1:15)</button></div>
      <p class="hint">10 questions · 10 points per correct answer · Beat your own score.</p>
    </section>`;
}

function renderRoom() {
  const room = state.room;
  const players = room.players.map((player) => `
    <div class="player ${player.id === state.playerId ? "you" : ""}">
      <div><strong>${escapeHtml(player.name)}</strong><small>${player.id === room.hostId ? "HOST" : "PLAYER"} ${player.id === state.playerId ? "· YOU" : ""}</small></div>
      <span class="score">${room.scores[player.id] ?? 0}</span>
      <span class="ready ${player.ready ? "is-ready" : ""}">${player.ready ? "READY" : "NOT READY"}</span>
    </div>`).join("");

  let game = "";
  if (room.status === "waiting") {
    game = `
      <div class="room-code-block"><span>ROOM CODE</span><strong>${escapeHtml(room.code)}</strong><button class="text-button" data-action="copy">Copy code</button></div>
      <p class="hint">Share this code with one opponent. Both players must be ready to start.</p>
      <button class="primary wide" data-action="ready">${room.players.find(p => p.id === state.playerId)?.ready ? "Cancel ready" : "I'm ready"}</button>`;
  } else if (room.status === "playing") {
    game = renderGame(room);
  } else {
    game = `<div class="winner"><div class="eyebrow">MATCH COMPLETE</div><h2>${escapeHtml(room.winnerName || "Winner")} wins the arena!</h2><button class="primary" data-action="leave">Back to lobby</button></div>`;
  }

  return `
    <section class="topbar"><div><span class="live-dot"></span> ${escapeHtml(state.connection.toUpperCase())}</div><button class="text-button" data-action="leave">Leave room</button></section>
    <section class="panel room-panel">
      <div class="room-heading"><div><div class="eyebrow">ROOM ${escapeHtml(room.code)}</div><h2>${room.status === "playing" ? "THE BATTLE" : room.status === "finished" ? "FINAL SCORE" : "WAITING ROOM"}</h2></div><span class="status-pill">${escapeHtml(room.status)}</span></div>
      <div class="players">${players}</div>
      ${game}
    </section>`;
}

function renderGame(room) {
  const round = room.round;
  if (!round) return `<p>Preparing next round…</p>`;
  const items = state.expressionItems.map((item) => `
    <button class="expression-item ${state.selected.includes(item.id) ? "selected" : ""}" data-item="${escapeHtml(item.id)}">
      ${escapeHtml(item.label)}
    </button>`).join("");
  const canSubmit = state.expressionItems.length === 1;
  return `
    <div class="battle-meta"><div><span>ROUND</span><strong>${room.roundNumber} / 5</strong></div><div><span>TARGET</span><strong class="target">${round.target}</strong></div></div>
    <div class="cards-row">${round.cards.map(c => `<div class="number-card">${c.value}</div>`).join("")}</div>
    <p class="instruction">Select two cards or expressions, then choose an operator to combine them.</p>
    <div class="expression-area">${items || '<span class="hint">No expressions left.</span>'}</div>
    <div class="operators">
      ${["+", "-", "*", "/"].map(op => `<button class="operator" data-op="${op}" ${state.selected.length !== 2 ? "disabled" : ""}>${op}</button>`).join("")}
    </div>
    <div class="builder-footer">
      <span class="hint">${state.expressionItems.length} expression item(s) remaining</span>
      <div class="builder-actions">
        <button class="undo" data-action="undo" ${canUndo() ? "" : "disabled"}>Undo</button>
        <button class="primary" data-action="submit" ${canSubmit ? "" : "disabled"}>Submit solution</button>
      </div>
    </div>
    <p class="hint">Combine every card exactly once. Division by zero and invalid expressions are rejected.</p>`;
}

function render() {
  const connection = `<div class="connection ${state.connection === "connected" ? "online" : ""}"><span></span>${escapeHtml(state.connection)}</div>`;
  app.innerHTML = `
    <main class="shell">
      <header class="header"><a class="brand" href="#">OA<span>.</span></a>${connection}</header>
      ${state.solo ? `<section class="panel room-panel solo-panel"><div class="room-heading"><div><div class="eyebrow">SOLO TIME TRIAL</div><h2>BEAT THE CLOCK</h2></div><button class="text-button" data-action="solo-lobby">Exit</button></div>${renderSolo()}</section>` : state.room ? renderRoom() : renderLobby()}
      ${state.error ? `<div class="message error">${escapeHtml(state.error)}</div>` : ""}
      ${state.info && !state.error ? `<div class="message">${escapeHtml(state.info)}</div>` : ""}
      <footer>OPERAND ARENA <span>·</span> BUILT FOR COMPETITIVE THINKING</footer>
    </main>`;
}

app.addEventListener("click", async (event) => {
  const actionButton = event.target.closest("[data-action]");
  const itemButton = event.target.closest("[data-item]");
  const operatorButton = event.target.closest("[data-op]");

  if (itemButton) {
    if (state.solo?.answered || state.solo?.finished) return;
    const id = itemButton.dataset.item;
    state.selected = state.selected.includes(id)
      ? state.selected.filter((item) => item !== id)
      : [...state.selected, id].slice(-2);
    render();
    return;
  }

  if (operatorButton) {
    if (state.solo?.answered || state.solo?.finished) return;
    try {
      const next = combineNodes(state.expressionItems, state.selected, operatorButton.dataset.op);
      state.history.push(snapshotItems(state.expressionItems));
      state.expressionItems = next;
      state.selected = [];
      state.error = "";
    } catch (error) {
      state.error = error.message;
    }
    render();
    return;
  }

  if (!actionButton) return;
  const action = actionButton.dataset.action;

  if (action === "undo" || action === "solo-undo") {
    undoLastMove();
    render();
  } else if (action === "solo-normal") {
    state.room = null;
    startSolo("normal");
  } else if (action === "solo-tough") {
    state.room = null;
    startSolo("tough");
  } else if (action === "solo-submit") {
    submitSolo();
  } else if (action === "solo-next") {
    nextSoloQuestion();
  } else if (action === "solo-again") {
    startSolo(state.solo?.difficulty || "normal");
  } else if (action === "solo-lobby") {
    stopSoloTimer();
    state.solo = null;
    resetBuilder();
    state.info = "Choose a game mode.";
    render();
  } else if (action === "create") {
    const name = playerName();
    if (name) send("create", { name });
  } else if (action === "join") {
    const name = playerName();
    const code = document.querySelector("#room-code")?.value.trim().toUpperCase();
    if (!code || code.length !== 6) {
      state.error = "Enter a valid 6-character room code.";
      render();
    } else if (name) send("join", { name, code });
  } else if (action === "ready") {
    const me = state.room.players.find(p => p.id === state.playerId);
    send("ready", { ready: !me?.ready });
  } else if (action === "copy") {
    await navigator.clipboard.writeText(state.room.code);
    state.info = "Room code copied.";
    render();
  } else if (action === "submit") {
    if (state.expressionItems.length !== 1) return;
    send("submit", { expression: state.expressionItems[0].node });
  } else if (action === "leave") {
    send("leave");
    state.room = null;
    state.playerId = null;
    resetBuilder();
    render();
  }
});

connect();
render();
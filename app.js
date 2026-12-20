"use strict";

const PIECES = {
  K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟"
};
const bots = Array.from({ length: 30 }, (_, index) => ({
  name: `Bot ${String(index + 1).padStart(2, "0")}`,
  elo: 600 + index * 80
}));

const boardElement = document.querySelector("#board");
const botSelect = document.querySelector("#bot-select");
const colorSelect = document.querySelector("#color-select");
const worker = new Worker("./bot-worker.js");
let position = ChessCore.fromFEN(ChessCore.START_FEN);
let humanColor = "w";
let boardFlipped = false;
let selectedSquare = -1;
let highlightedMoves = [];
let lastMove = null;
let history = [];
let repetitions = {};
let botThinking = false;
let finished = false;

for (const bot of bots) {
  const option = document.createElement("option");
  option.value = String(bot.elo);
  option.textContent = `${bot.name} · ${bot.elo} Elo`;
  botSelect.append(option);
}

function recordPosition() {
  const key = ChessCore.positionKey(position);
  repetitions[key] = (repetitions[key] || 0) + 1;
}

function render() {
  const order = Array.from({ length: 64 }, (_, index) =>
    boardFlipped ? 63 - index : index);
  boardElement.replaceChildren();
  for (const square of order) {
    const piece = position.board[square];
    const button = document.createElement("button");
    const file = square % 8;
    const rank = Math.floor(square / 8);
    button.type = "button";
    button.className = `square ${(rank + file) % 2 === 0 ? "light" : "dark"}`;
    button.setAttribute("role", "gridcell");
    button.setAttribute("aria-label", `${ChessCore.squareName(square)}${piece ? ` ${pieceName(piece)}` : ""}`);
    if (square === selectedSquare) button.classList.add("selected");
    if (lastMove && (square === lastMove.from || square === lastMove.to)) button.classList.add("last-move");
    const targetMove = highlightedMoves.find((move) => move.to === square);
    if (targetMove) {
      button.classList.add("capture-target");
      const dot = document.createElement("span");
      dot.className = "legal-dot";
      button.append(dot);
    }
    if (piece) {
      const glyph = document.createElement("span");
      glyph.className = `piece ${piece === piece.toUpperCase() ? "white" : "black"}`;
      glyph.textContent = PIECES[piece];
      button.append(glyph);
    }
    button.addEventListener("click", () => onSquareClick(square));
    boardElement.append(button);
  }

  const ranks = boardFlipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const files = boardFlipped ? ["h", "g", "f", "e", "d", "c", "b", "a"] :
    ["a", "b", "c", "d", "e", "f", "g", "h"];
  document.querySelector("#rank-labels").innerHTML = ranks.map((rank) => `<span>${rank}</span>`).join("");
  document.querySelector("#file-labels").innerHTML = files.map((file) => `<span>${file}</span>`).join("");

  const activeColor = position.turn;
  document.querySelector("#human-indicator").classList.toggle("active", activeColor === humanColor && !finished);
  document.querySelector("#opponent-indicator").classList.toggle("active", activeColor !== humanColor && !finished);
  document.querySelector("#undo-move").disabled = history.length === 0 || botThinking;
  document.querySelector("#new-game").disabled = botThinking;
  botSelect.disabled = botThinking;
  colorSelect.disabled = botThinking;
  document.querySelector("#move-count").textContent = `${history.length} ${history.length === 1 ? "Zug" : "Züge"}`;
  renderMoves();
}

function pieceName(piece) {
  const names = { k: "König", q: "Dame", r: "Turm", b: "Läufer", n: "Springer", p: "Bauer" };
  return `${piece === piece.toUpperCase() ? "weißer" : "schwarzer"} ${names[piece.toLowerCase()]}`;
}

function renderMoves() {
  const list = document.querySelector("#move-list");
  list.replaceChildren();
  if (!history.length) {
    const empty = document.createElement("li");
    empty.className = "empty-moves";
    empty.textContent = "Die Züge erscheinen hier.";
    list.append(empty);
    return;
  }
  history.forEach((entry, index) => {
    if (index % 2 === 0) {
      const item = document.createElement("li");
      item.value = Math.floor(index / 2) + 1;
      item.textContent = entry.notation;
      list.append(item);
    } else {
      const previous = list.lastElementChild;
      const item = document.createElement("li");
      item.value = previous.value;
      item.textContent = entry.notation;
      list.append(item);
    }
  });
  list.scrollTop = list.scrollHeight;
}

function onSquareClick(square) {
  if (finished || botThinking || position.turn !== humanColor) return;
  const move = highlightedMoves.find((candidate) => candidate.to === square);
  if (selectedSquare >= 0 && move) {
    makeMove(choosePromotion(move));
    return;
  }
  const piece = position.board[square];
  if (piece && (piece === piece.toUpperCase() ? "w" : "b") === humanColor) {
    selectedSquare = square;
    highlightedMoves = ChessCore.legalMoves(position, square);
  } else {
    selectedSquare = -1;
    highlightedMoves = [];
  }
  render();
}

function choosePromotion(move) {
  if (!move.promotion) return move;
  const choice = window.prompt("Umwandeln in Dame, Turm, Läufer oder Springer? (D/T/L/S)", "D");
  const promotion = { d: "q", t: "r", l: "b", s: "n" }[(choice || "d").trim().toLowerCase()] || "q";
  return Object.assign({}, move, { promotion });
}

function notationFor(move, before) {
  if (move.castle === "king") return "O-O";
  if (move.castle === "queen") return "O-O-O";
  const separator = before.board[move.to] || move.enPassant ? "×" : "–";
  return `${ChessCore.squareName(move.from)}${separator}${ChessCore.squareName(move.to)}${move.promotion ? `=${move.promotion.toUpperCase()}` : ""}`;
}

function makeMove(move) {
  const before = position;
  history.push({ position: before, lastMove, notation: notationFor(move, before) });
  position = ChessCore.applyMove(position, move);
  lastMove = move;
  selectedSquare = -1;
  highlightedMoves = [];
  recordPosition();
  const status = ChessCore.gameStatus(position, repetitions);
  if (status.over) {
    finished = true;
    const text = status.reason === "checkmate" ?
      `${status.winner === humanColor ? "Du gewinnst" : "Der Bot gewinnt"} – Schachmatt.` :
      status.reason === "stalemate" ? "Remis – Patt." :
        status.reason === "fifty-move" ? "Remis – 50-Züge-Regel." : "Remis.";
    setStatus(text, "finished");
  } else if (status.check) {
    setStatus(position.turn === humanColor ? "Du stehst im Schach." : "Der Bot steht im Schach.", "");
  } else {
    setStatus(position.turn === humanColor ? "Dein Zug" : "Der Bot denkt …", position.turn === humanColor ? "" : "thinking");
  }
  render();
  if (!finished && position.turn !== humanColor) requestBotMove();
}

function requestBotMove() {
  botThinking = true;
  render();
  const elo = Number(botSelect.value);
  setStatus(`Bot berechnet seinen Zug · ${elo} Elo`, "thinking");
  worker.postMessage({ fen: ChessCore.toFEN(position), elo });
}

worker.addEventListener("message", (event) => {
  botThinking = false;
  if (event.data.error) {
    setStatus(`Bot-Fehler: ${event.data.error}`, "finished");
    finished = true;
    render();
    return;
  }
  const move = ChessCore.moveFromUci(position, event.data.move);
  if (!move) {
    setStatus("Der Bot hat einen ungültigen Zug geliefert.", "finished");
    finished = true;
    render();
    return;
  }
  makeMove(move);
});

worker.addEventListener("error", () => {
  botThinking = false;
  finished = true;
  setStatus("Der Schach-Bot konnte nicht gestartet werden.", "finished");
  render();
});

function setStatus(text, state) {
  document.querySelector("#status-text").textContent = text;
  document.querySelector("#game-status").className = `status-bar ${state || ""}`;
}

function resetGame() {
  position = ChessCore.fromFEN(ChessCore.START_FEN);
  humanColor = colorSelect.value;
  boardFlipped = humanColor === "b";
  selectedSquare = -1;
  highlightedMoves = [];
  lastMove = null;
  history = [];
  repetitions = {};
  botThinking = false;
  finished = false;
  recordPosition();
  const bot = bots.find((candidate) => candidate.elo === Number(botSelect.value));
  document.querySelector("#opponent-name").textContent = bot.name;
  document.querySelector("#opponent-elo").textContent = `${bot.elo} Elo`;
  document.querySelector("#rating-value").innerHTML = `${bot.elo} <small>ELO</small>`;
  document.querySelector("#human-color").textContent = humanColor === "w" ? "Weiß" : "Schwarz";
  setStatus(humanColor === "w" ? "Dein Zug" : "Der Bot denkt …", humanColor === "w" ? "" : "thinking");
  render();
  if (humanColor === "b") requestBotMove();
}

document.querySelector("#new-game").addEventListener("click", resetGame);
document.querySelector("#flip-board").addEventListener("click", () => {
  boardFlipped = !boardFlipped;
  render();
});
document.querySelector("#undo-move").addEventListener("click", () => {
  if (!history.length || botThinking) return;
  const plies = history.length >= 2 ? 2 : 1;
  for (let index = 0; index < plies; index += 1) {
    const previous = history.pop();
    position = previous.position;
    lastMove = previous.lastMove;
  }
  repetitions = {};
  repetitions[ChessCore.positionKey(position)] = 1;
  for (const entry of history) {
    const key = ChessCore.positionKey(entry.position);
    repetitions[key] = (repetitions[key] || 0) + 1;
  }
  finished = false;
  setStatus(position.turn === humanColor ? "Dein Zug" : "Der Bot ist am Zug.", "");
  render();
  if (position.turn !== humanColor) requestBotMove();
});
botSelect.addEventListener("change", () => {
  resetGame();
});
colorSelect.addEventListener("change", () => {
  resetGame();
});

resetGame();

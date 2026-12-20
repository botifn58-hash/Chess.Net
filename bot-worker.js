"use strict";

importScripts("./chess-core.js");

const VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 0 };
const MATE = 100000;
let table;

function evaluate(position) {
  let score = 0;
  const board = position.board;
  for (let square = 0; square < 64; square += 1) {
    const piece = board[square];
    if (!piece) continue;
    const type = piece.toLowerCase();
    const sign = piece === piece.toUpperCase() ? 1 : -1;
    const file = square % 8;
    const rank = Math.floor(square / 8);
    const advance = sign === 1 ? 6 - rank : rank - 1;
    const center = 7 - (Math.abs(file * 2 - 7) + Math.abs(rank * 2 - 7)) / 2;
    let positional = 0;
    if (type === "p") positional = advance * 7 + center * 1.5;
    if (type === "n") positional = center * 5;
    if (type === "b") positional = center * 3;
    if (type === "r") positional = advance * 1.5;
    score += sign * (VALUES[type] + positional);
  }
  return position.turn === "w" ? score : -score;
}

function moveOrder(position, move) {
  const captured = move.enPassant ? 100 : (position.board[move.to] ? VALUES[position.board[move.to].toLowerCase()] : 0);
  return (move.promotion ? VALUES[move.promotion] : 0) + captured * 10 -
    (position.board[move.from].toLowerCase() === "p" ? 0 : VALUES[position.board[move.from].toLowerCase()]);
}

function search(position, depth, alpha, beta, ply) {
  if (position.halfmove >= 100) return 0;
  const key = ChessCore.toFEN(position).split(" ").slice(0, 4).join(" ");
  const cached = table.get(key);
  if (cached && cached.depth >= depth) return cached.score;
  const moves = ChessCore.legalMoves(position);
  if (!moves.length) {
    return ChessCore.inCheck(position, position.turn) ? -MATE + ply : 0;
  }
  if (depth <= 0) return evaluate(position);

  moves.sort((a, b) => moveOrder(position, b) - moveOrder(position, a));
  let best = -MATE;
  for (const move of moves) {
    const score = -search(ChessCore.applyMove(position, move), depth - 1, -beta, -alpha, ply + 1);
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  table.set(key, { depth, score: best });
  return best;
}

function gaussian() {
  const first = Math.max(Math.random(), 1e-10);
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * Math.random());
}

self.onmessage = (event) => {
  try {
    const { fen, elo } = event.data;
    const position = ChessCore.fromFEN(fen);
    const moves = ChessCore.legalMoves(position);
    if (!moves.length) throw new Error("In dieser Stellung gibt es keinen legalen Zug.");

    const depth = elo < 1000 ? 1 : elo < 1600 ? 2 : elo < 2400 ? 3 : 4;
    const noise = Math.max(12, (3000 - elo) * 0.075);
    table = new Map();
    moves.sort((a, b) => moveOrder(position, b) - moveOrder(position, a));
    let bestMove = moves[0];
    let bestChoice = -Infinity;
    for (const move of moves) {
      const score = -search(ChessCore.applyMove(position, move), depth - 1, -MATE, MATE, 1);
      const choice = score + gaussian() * noise;
      if (choice > bestChoice) {
        bestChoice = choice;
        bestMove = move;
      }
    }
    self.postMessage({ move: ChessCore.moveToUci(bestMove) });
  } catch (error) {
    self.postMessage({ error: error.message || "Der Bot konnte keinen Zug berechnen." });
  }
};

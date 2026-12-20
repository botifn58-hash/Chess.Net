"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Chess = require("../chess-core.js");
const uciMoves = (position) => Chess.legalMoves(position).map(Chess.moveToUci);

test("start position has 20 legal moves and e2-e4 updates the turn", () => {
  const position = Chess.fromFEN(Chess.START_FEN);
  assert.equal(Chess.legalMoves(position).length, 20);
  const move = Chess.moveFromUci(position, "e2e4");
  assert.ok(move);
  const next = Chess.applyMove(position, move);
  assert.equal(next.turn, "b");
  assert.equal(next.board[Chess.squareIndex("e4")], "P");
  assert.equal(next.ep, Chess.squareIndex("e3"));
});

test("castling is available only through unattacked empty squares", () => {
  const open = Chess.fromFEN("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  assert.ok(uciMoves(open).includes("e1g1"));
  assert.ok(uciMoves(open).includes("e1c1"));
  const checked = Chess.fromFEN("4kr2/8/8/8/8/8/8/4K2R w K - 0 1");
  assert.ok(!uciMoves(checked).includes("e1g1"));
});

test("en passant removes the captured pawn and promotion offers all piece choices", () => {
  const ep = Chess.fromFEN("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
  const epMove = Chess.moveFromUci(ep, "e5d6");
  assert.ok(epMove);
  const afterEp = Chess.applyMove(ep, epMove);
  assert.equal(afterEp.board[Chess.squareIndex("d5")], null);
  assert.equal(afterEp.board[Chess.squareIndex("d6")], "P");

  const promotion = Chess.fromFEN("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
  assert.deepEqual(uciMoves(promotion).filter((move) => move.startsWith("a7a8")).sort(),
    ["a7a8b", "a7a8n", "a7a8q", "a7a8r"]);
});

test("checkmate and stalemate are distinguished", () => {
  const mate = Chess.fromFEN("7k/6Q1/6K1/8/8/8/8/8 b - - 0 1");
  assert.deepEqual(Chess.gameStatus(mate), { over: true, reason: "checkmate", winner: "w" });
  const stalemate = Chess.fromFEN("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  assert.deepEqual(Chess.gameStatus(stalemate), { over: true, reason: "stalemate", winner: null });
});

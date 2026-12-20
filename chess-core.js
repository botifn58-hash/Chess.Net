(function (root) {
  "use strict";

  const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const FILES = "abcdefgh";
  const KNIGHT_STEPS = [-17, -15, -10, -6, 6, 10, 15, 17];
  const KING_STEPS = [-9, -8, -7, -1, 1, 7, 8, 9];
  const BISHOP_STEPS = [-9, -7, 7, 9];
  const ROOK_STEPS = [-8, -1, 1, 8];
  const PROMOTIONS = ["q", "r", "b", "n"];

  function colorOf(piece) {
    return piece === piece.toUpperCase() ? "w" : "b";
  }

  function inside(square) {
    return square >= 0 && square < 64;
  }

  function sameRank(a, b) {
    return Math.floor(a / 8) === Math.floor(b / 8);
  }

  function squareName(square) {
    return FILES[square % 8] + (8 - Math.floor(square / 8));
  }

  function squareIndex(name) {
    if (!/^[a-h][1-8]$/.test(name)) return -1;
    return (8 - Number(name[1])) * 8 + FILES.indexOf(name[0]);
  }

  function fromFEN(fen) {
    const fields = fen.trim().split(/\s+/);
    if (fields.length !== 6) throw new Error("Ungültige FEN-Position.");
    const board = Array(64).fill(null);
    const rows = fields[0].split("/");
    if (rows.length !== 8) throw new Error("Ungültige FEN-Position.");
    rows.forEach((row, rank) => {
      let file = 0;
      for (const token of row) {
        if (/[1-8]/.test(token)) {
          file += Number(token);
        } else if (/[prnbqkPRNBQK]/.test(token)) {
          if (file >= 8) throw new Error("Ungültige FEN-Position.");
          board[rank * 8 + file] = token;
          file += 1;
        } else {
          throw new Error("Ungültige FEN-Position.");
        }
      }
      if (file !== 8) throw new Error("Ungültige FEN-Position.");
    });
    const ep = fields[3] === "-" ? -1 : squareIndex(fields[3]);
    if (!["w", "b"].includes(fields[1]) || (fields[3] !== "-" && ep < 0)) {
      throw new Error("Ungültige FEN-Position.");
    }
    return {
      board,
      turn: fields[1],
      castling: fields[2] === "-" ? "" : fields[2],
      ep,
      halfmove: Number(fields[4]),
      fullmove: Number(fields[5])
    };
  }

  function toFEN(position) {
    const rows = [];
    for (let rank = 0; rank < 8; rank += 1) {
      let row = "";
      let empty = 0;
      for (let file = 0; file < 8; file += 1) {
        const piece = position.board[rank * 8 + file];
        if (!piece) {
          empty += 1;
        } else {
          if (empty) row += empty;
          empty = 0;
          row += piece;
        }
      }
      if (empty) row += empty;
      rows.push(row);
    }
    return `${rows.join("/")} ${position.turn} ${position.castling || "-"} ${position.ep < 0 ? "-" : squareName(position.ep)} ${position.halfmove} ${position.fullmove}`;
  }

  function isSquareAttacked(position, target, byColor) {
    const board = position.board;
    const targetFile = target % 8;
    const targetRank = Math.floor(target / 8);
    const pawnSourceRank = targetRank + (byColor === "w" ? 1 : -1);
    for (const fileOffset of [-1, 1]) {
      const file = targetFile + fileOffset;
      if (file >= 0 && file < 8 && pawnSourceRank >= 0 && pawnSourceRank < 8) {
        const piece = board[pawnSourceRank * 8 + file];
        if (piece === (byColor === "w" ? "P" : "p")) return true;
      }
    }
    for (const step of KNIGHT_STEPS) {
      const from = target + step;
      if (!inside(from)) continue;
      const df = Math.abs((from % 8) - targetFile);
      const dr = Math.abs(Math.floor(from / 8) - targetRank);
      if (df * dr === 2 && board[from] === (byColor === "w" ? "N" : "n")) return true;
    }
    for (const step of KING_STEPS) {
      const from = target + step;
      if (inside(from) && Math.abs((from % 8) - targetFile) <= 1 &&
          board[from] === (byColor === "w" ? "K" : "k")) return true;
    }
    for (const [steps, types] of [
      [BISHOP_STEPS, byColor === "w" ? ["B", "Q"] : ["b", "q"]],
      [ROOK_STEPS, byColor === "w" ? ["R", "Q"] : ["r", "q"]]
    ]) {
      for (const step of steps) {
        let square = target + step;
        while (inside(square) && Math.abs((square % 8) - ((square - step) % 8)) <= 1) {
          const piece = board[square];
          if (piece) {
            if (types.includes(piece)) return true;
            break;
          }
          square += step;
        }
      }
    }
    return false;
  }

  function kingSquare(position, color) {
    return position.board.indexOf(color === "w" ? "K" : "k");
  }

  function inCheck(position, color) {
    const king = kingSquare(position, color);
    return king < 0 || isSquareAttacked(position, king, color === "w" ? "b" : "w");
  }

  function pseudoMoves(position) {
    const moves = [];
    const { board, turn } = position;
    const forward = turn === "w" ? -8 : 8;
    const homeRank = turn === "w" ? 7 : 0;
    const pawnStartRank = turn === "w" ? 6 : 1;
    const promotionRank = turn === "w" ? 0 : 7;

    function add(from, to, extras) {
      const target = board[to];
      if (target && (colorOf(target) === turn || target.toLowerCase() === "k")) return;
      moves.push(Object.assign({ from, to }, extras || {}));
    }

    for (let from = 0; from < 64; from += 1) {
      const piece = board[from];
      if (!piece || colorOf(piece) !== turn) continue;
      const type = piece.toLowerCase();
      const file = from % 8;

      if (type === "p") {
        const one = from + forward;
        if (inside(one) && !board[one]) {
          if (Math.floor(one / 8) === promotionRank) {
            for (const promotion of PROMOTIONS) add(from, one, { promotion });
          } else {
            add(from, one);
            const two = from + 2 * forward;
            if (Math.floor(from / 8) === pawnStartRank && !board[two]) {
              add(from, two, { doublePawn: true });
            }
          }
        }
        for (const fileStep of [-1, 1]) {
          const to = from + forward + fileStep;
          if (!inside(to) || Math.abs((to % 8) - file) !== 1) continue;
          if (board[to] && colorOf(board[to]) !== turn && board[to].toLowerCase() !== "k") {
            if (Math.floor(to / 8) === promotionRank) {
              for (const promotion of PROMOTIONS) add(from, to, { promotion });
            } else {
              add(from, to);
            }
          } else if (to === position.ep) {
            moves.push({ from, to, enPassant: true });
          }
        }
      } else if (type === "n") {
        for (const step of KNIGHT_STEPS) {
          const to = from + step;
          if (inside(to) && Math.abs((to % 8) - file) <= 2) add(from, to);
        }
      } else if (type === "k") {
        for (const step of KING_STEPS) {
          const to = from + step;
          if (inside(to) && Math.abs((to % 8) - file) <= 1) add(from, to);
        }
        if (from === homeRank * 8 + 4 && !inCheck(position, turn)) {
          const enemy = turn === "w" ? "b" : "w";
          const kingRight = turn === "w" ? "K" : "k";
          const queenRight = turn === "w" ? "Q" : "q";
          if (position.castling.includes(kingRight) && !board[from + 1] && !board[from + 2] &&
              board[from + 3] === (turn === "w" ? "R" : "r") &&
              !isSquareAttacked(position, from + 1, enemy) &&
              !isSquareAttacked(position, from + 2, enemy)) {
            moves.push({ from, to: from + 2, castle: "king" });
          }
          if (position.castling.includes(queenRight) && !board[from - 1] && !board[from - 2] &&
              !board[from - 3] && board[from - 4] === (turn === "w" ? "R" : "r") &&
              !isSquareAttacked(position, from - 1, enemy) &&
              !isSquareAttacked(position, from - 2, enemy)) {
            moves.push({ from, to: from - 2, castle: "queen" });
          }
        }
      } else {
        const directions = type === "b" ? BISHOP_STEPS :
          type === "r" ? ROOK_STEPS : KING_STEPS;
        const sliding = type !== "k";
        for (const step of directions) {
          let to = from + step;
          while (inside(to) && Math.abs((to % 8) - ((to - step) % 8)) <= 1) {
            const target = board[to];
            if (target) {
              add(from, to);
              break;
            }
            add(from, to);
            if (!sliding) break;
            to += step;
          }
        }
      }
    }
    return moves;
  }

  function applyMove(position, move) {
    const board = position.board.slice();
    const piece = board[move.from];
    const captured = move.enPassant ? board[move.to + (position.turn === "w" ? 8 : -8)] : board[move.to];
    board[move.from] = null;
    if (move.enPassant) board[move.to + (position.turn === "w" ? 8 : -8)] = null;
    if (move.castle === "king") {
      board[move.to - 1] = board[move.to + 1];
      board[move.to + 1] = null;
    } else if (move.castle === "queen") {
      board[move.to + 1] = board[move.to - 2];
      board[move.to - 2] = null;
    }
    board[move.to] = move.promotion ?
      (position.turn === "w" ? move.promotion.toUpperCase() : move.promotion) : piece;

    let castling = position.castling;
    const removeRight = (right) => { castling = castling.replace(right, ""); };
    if (piece.toLowerCase() === "k") {
      removeRight(position.turn === "w" ? "K" : "k");
      removeRight(position.turn === "w" ? "Q" : "q");
    }
    for (const [square, right] of [[56, "Q"], [63, "K"], [0, "q"], [7, "k"]]) {
      if (move.from === square || move.to === square) removeRight(right);
    }
    const ep = piece.toLowerCase() === "p" && Math.abs(move.to - move.from) === 16 ?
      (move.from + move.to) / 2 : -1;
    return {
      board,
      turn: position.turn === "w" ? "b" : "w",
      castling,
      ep,
      halfmove: piece.toLowerCase() === "p" || captured ? 0 : position.halfmove + 1,
      fullmove: position.fullmove + (position.turn === "b" ? 1 : 0)
    };
  }

  function legalMoves(position, from) {
    return pseudoMoves(position)
      .filter((move) => (from === undefined || move.from === from) &&
        !inCheck(applyMove(position, move), position.turn));
  }

  function positionKey(position) {
    return toFEN(position).split(" ").slice(0, 4).join(" ");
  }

  function insufficientMaterial(position) {
    const pieces = position.board.filter((piece) => piece && piece.toLowerCase() !== "k");
    if (pieces.some((piece) => ["p", "r", "q"].includes(piece.toLowerCase()))) return false;
    if (pieces.length <= 1) return true;
    if (pieces.every((piece) => piece.toLowerCase() === "b")) {
      const bishopSquares = position.board
        .map((piece, square) => piece && piece.toLowerCase() === "b" ? square : -1)
        .filter((square) => square >= 0);
      return bishopSquares.every((square) =>
        (square % 8 + Math.floor(square / 8)) % 2 ===
        (bishopSquares[0] % 8 + Math.floor(bishopSquares[0] / 8)) % 2);
    }
    return false;
  }

  function gameStatus(position, repetitions) {
    const moves = legalMoves(position);
    if (!moves.length) {
      return inCheck(position, position.turn) ?
        { over: true, reason: "checkmate", winner: position.turn === "w" ? "b" : "w" } :
        { over: true, reason: "stalemate", winner: null };
    }
    if (position.halfmove >= 100) return { over: true, reason: "fifty-move", winner: null };
    if ((repetitions && repetitions[positionKey(position)] >= 3) ||
        insufficientMaterial(position)) return { over: true, reason: "draw", winner: null };
    return { over: false, check: inCheck(position, position.turn) };
  }

  function moveToUci(move) {
    return squareName(move.from) + squareName(move.to) + (move.promotion || "");
  }

  function moveFromUci(position, uci) {
    return legalMoves(position).find((move) => moveToUci(move) === uci);
  }

  root.ChessCore = {
    START_FEN,
    applyMove,
    fromFEN,
    gameStatus,
    inCheck,
    legalMoves,
    moveFromUci,
    moveToUci,
    positionKey,
    squareIndex,
    squareName,
    toFEN
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.ChessCore;
  }
})(typeof globalThis === "undefined" ? this : globalThis);

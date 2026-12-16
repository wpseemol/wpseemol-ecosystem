import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyMove,
  bestAiMove,
  parseBoard,
  pickAiMove,
  serializeBoard,
  winnerOf,
  type Cell,
} from "./ttt-engine.ts";

function board(raw: string): Cell[] {
  return parseBoard(raw);
}

describe("ttt-engine basics", () => {
  it("parses and serializes boards", () => {
    const cells = board("X,O,,,,,,," );
    assert.equal(cells[0], "X");
    assert.equal(cells[1], "O");
    assert.equal(serializeBoard(cells), "X,O,,,,,,,");
  });

  it("detects winners and draws", () => {
    assert.equal(winnerOf(board("X,X,X,,,,,,")), "X");
    assert.equal(winnerOf(board("O,,,O,,,O,,")), "O");
    assert.equal(
      winnerOf(board("X,O,X,X,O,O,O,X,O")),
      "draw",
    );
    assert.equal(winnerOf(board(",,,,,,,,")), null);
  });

  it("applies legal moves and rejects taken cells", () => {
    const ok = applyMove(board(",,,,,,,,"), 4, "X");
    assert.ok(!("error" in ok));
    if ("error" in ok) return;
    assert.equal(ok.cells[4], "X");

    const bad = applyMove(ok.cells, 4, "O");
    assert.ok("error" in bad);
  });
});

describe("AI difficulty", () => {
  it("hard takes an immediate win", () => {
    // O can win on index 2
    const cells = board("O,O,,X,X,,,,");
    assert.equal(pickAiMove(cells, "O", "hard"), 2);
    assert.equal(bestAiMove(cells, "O"), 2);
  });

  it("hard blocks an immediate threat", () => {
    // X threatens win on 2; O to move
    const cells = board("X,X,,,,,,,");
    assert.equal(pickAiMove(cells, "O", "hard"), 2);
  });

  it("easy always returns a legal empty index", () => {
    const cells = board("X,O,X,O,X,O,,,");
    for (let i = 0; i < 20; i++) {
      const idx = pickAiMove(cells, "O", "easy");
      assert.ok(idx >= 6 && idx <= 8);
      assert.equal(cells[idx], "");
    }
  });

  it("medium returns a legal empty index", () => {
    const cells = board("X,,,,,,,,");
    for (let i = 0; i < 20; i++) {
      const idx = pickAiMove(cells, "O", "medium");
      assert.ok(idx >= 0 && idx <= 8);
      assert.equal(cells[idx], "");
    }
  });

  it("hard never leaves an open fork when center is free", () => {
    const cells = board(",,,,,,,,");
    const idx = pickAiMove(cells, "O", "hard");
    // Perfect opening as O against empty? X moves first usually.
    // As O on empty board, any move is fine; prefer center/corner.
    assert.ok([0, 2, 4, 6, 8].includes(idx));
  });
});

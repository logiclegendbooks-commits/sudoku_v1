import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const samples = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "data/sample-puzzles.json"), "utf8")
);

function hasNoDuplicates(grid) {
  const groups = [];
  for (let r = 0; r < 9; r++) groups.push(Array.from({ length: 9 }, (_, c) => grid[r * 9 + c]));
  for (let c = 0; c < 9; c++) groups.push(Array.from({ length: 9 }, (_, r) => grid[r * 9 + c]));
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const box = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) box.push(grid[(br * 3 + r) * 9 + (bc * 3 + c)]);
      }
      groups.push(box);
    }
  }
  for (const g of groups) {
    const seen = new Set();
    for (const ch of g) {
      if (ch === "0") continue;
      if (seen.has(ch)) return false;
      seen.add(ch);
    }
  }
  return true;
}

test("all 3 sample puzzles and official solutions are valid Sudoku grids", () => {
  assert.equal(samples.length, 3);
  for (const p of samples) {
    assert.match(p.starting_grid, /^[0-9]{81}$/);
    assert.match(p.solution_grid, /^[1-9]{81}$/);
    assert.equal(hasNoDuplicates(p.starting_grid), true, `Puzzle ${p.puzzle_number} start invalid`);
    assert.equal(hasNoDuplicates(p.solution_grid), true, `Puzzle ${p.puzzle_number} solution invalid`);
    for (let i = 0; i < 81; i++) {
      if (p.starting_grid[i] !== "0") {
        assert.equal(
          p.starting_grid[i],
          p.solution_grid[i],
          `Puzzle ${p.puzzle_number} clue mismatch at ${i}`
        );
      }
    }
  }
});

test("detects duplicate digit in row", () => {
  const base = samples[0].solution_grid;
  const bad = "5" + base.slice(1); // already 5? ensure duplicate
  const dup = base[1] + base.slice(1);
  assert.equal(hasNoDuplicates(base), true);
  assert.equal(hasNoDuplicates(dup), false);
  assert.ok(bad.length === 81);
});

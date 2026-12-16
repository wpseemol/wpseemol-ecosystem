import type { CellValue, Grid } from "./types";

function rowCol(i: number): [number, number] {
  return [Math.floor(i / 9), i % 9];
}

export function isValidPlacement(grid: Grid, index: number, value: number): boolean {
  if (value < 1 || value > 9) return false;
  const [r, c] = rowCol(index);
  for (let i = 0; i < 9; i++) {
    if (i !== c && grid[r * 9 + i] === value) return false;
    if (i !== r && grid[i * 9 + c] === value) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let rr = br; rr < br + 3; rr++) {
    for (let cc = bc; cc < bc + 3; cc++) {
      const idx = rr * 9 + cc;
      if (idx !== index && grid[idx] === value) return false;
    }
  }
  return true;
}

function findEmpty(grid: Grid): number {
  return grid.findIndex((v) => v === 0);
}

/** Count solutions up to `limit` (typically 2 for uniqueness check). */
export function countSolutions(grid: Grid, limit = 2): number {
  const g = grid.slice() as Grid;
  let count = 0;

  function dfs(): boolean {
    if (count >= limit) return true;
    const i = findEmpty(g);
    if (i === -1) {
      count += 1;
      return count >= limit;
    }
    for (let v = 1; v <= 9; v++) {
      if (!isValidPlacement(g, i, v)) continue;
      g[i] = v as CellValue;
      if (dfs()) {
        g[i] = 0;
        return true;
      }
      g[i] = 0;
    }
    return false;
  }

  dfs();
  return count;
}

export function solve(grid: Grid): Grid | null {
  const g = grid.slice() as Grid;

  function dfs(): boolean {
    const i = findEmpty(g);
    if (i === -1) return true;
    const nums = shuffledDigits();
    for (const v of nums) {
      if (!isValidPlacement(g, i, v)) continue;
      g[i] = v as CellValue;
      if (dfs()) return true;
      g[i] = 0;
    }
    return false;
  }

  return dfs() ? g : null;
}

export function hasUniqueSolution(grid: Grid): boolean {
  return countSolutions(grid, 2) === 1;
}

export function isComplete(grid: Grid, solution: Grid): boolean {
  for (let i = 0; i < 81; i++) {
    if (grid[i] !== solution[i]) return false;
  }
  return true;
}

function shuffledDigits(): number[] {
  const a = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Generate a full valid filled board. */
export function generateFilledBoard(): Grid {
  const grid = Array.from({ length: 81 }, () => 0 as CellValue) as Grid;
  fill(grid);
  return grid;
}

function fill(grid: Grid): boolean {
  const i = findEmpty(grid);
  if (i === -1) return true;
  for (const v of shuffledDigits()) {
    if (!isValidPlacement(grid, i, v)) continue;
    grid[i] = v as CellValue;
    if (fill(grid)) return true;
    grid[i] = 0;
  }
  return false;
}

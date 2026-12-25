import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const row = {};
    headers.forEach((h, i) => {
      row[h] = values[i] ?? "";
    });
    return row;
  });
}

function isValidSudoku(grid, allowZeros) {
  if (typeof grid !== "string" || grid.length !== 81) return false;
  return allowZeros ? /^[0-9]{81}$/.test(grid) : /^[1-9]{81}$/.test(grid);
}

function checkCluesMatch(start, sol) {
  for (let i = 0; i < 81; i++) {
    if (start[i] !== "0" && start[i] !== sol[i]) return false;
  }
  return true;
}

function checkNoDuplicates(grid) {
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

async function main() {
  const fileArg = process.argv[2] || "data/sample-puzzles.json";
  const dryRun = process.argv.includes("--dry-run");
  const fullPath = path.resolve(process.cwd(), fileArg);

  if (!fs.existsSync(fullPath)) {
    console.error(`File not found: ${fullPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(fullPath, "utf8");
  const ext = path.extname(fullPath).toLowerCase();
  const rows = ext === ".csv" ? parseCsv(raw) : JSON.parse(raw);

  if (!Array.isArray(rows) || rows.length === 0) {
    console.error("Input file must contain a non-empty array/list of puzzles.");
    process.exit(1);
  }

  const puzzles = [];
  const solutions = [];

  for (const item of rows) {
    const num = Number(item.puzzle_number);
    const startingGrid = String(item.starting_grid || "").trim();
    const solutionGrid = String(item.solution_grid || "").trim();
    const title = String(item.title || `Puzzle ${num}`).trim();
    const difficulty = ["easy", "standard", "hard", "expert"].includes(item.difficulty)
      ? item.difficulty
      : "standard";
    const opensAt = String(item.opens_at || "2026-12-23T00:00:00+05:30").trim();
    const closesAt = String(item.closes_at || "2027-06-01T23:59:00+05:30").trim();

    if (!Number.isInteger(num) || num < 1 || num > 100) {
      throw new Error(`Invalid puzzle_number: ${item.puzzle_number}`);
    }
    if (!isValidSudoku(startingGrid, true) || !checkNoDuplicates(startingGrid)) {
      throw new Error(`Puzzle ${num}: invalid starting_grid`);
    }
    if (!isValidSudoku(solutionGrid, false) || !checkNoDuplicates(solutionGrid)) {
      throw new Error(`Puzzle ${num}: invalid solution_grid`);
    }
    if (!checkCluesMatch(startingGrid, solutionGrid)) {
      throw new Error(`Puzzle ${num}: solution_grid does not match starting_grid clues`);
    }

    puzzles.push({
      puzzle_number: num,
      title,
      starting_grid: startingGrid,
      difficulty,
      opens_at: opensAt,
      closes_at: closesAt,
    });
    solutions.push({
      puzzle_number: num,
      solution_grid: solutionGrid,
    });
  }

  console.log(`Validated ${puzzles.length} puzzle(s) and solution(s) from ${fileArg}.`);

  if (dryRun) {
    console.log("Dry run complete — no database writes performed.");
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    console.error("Tip: pass --dry-run to validate without connecting to Supabase.");
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { error: pErr } = await supabase
    .from("puzzles")
    .upsert(puzzles, { onConflict: "puzzle_number" });
  if (pErr) throw new Error(`Failed importing puzzles: ${pErr.message}`);

  const { error: sErr } = await supabase
    .from("official_solutions")
    .upsert(solutions, { onConflict: "puzzle_number" });
  if (sErr) throw new Error(`Failed importing official_solutions: ${sErr.message}`);

  console.log(`Successfully imported ${puzzles.length} puzzle(s) and solution(s).`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});

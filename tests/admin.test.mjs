import test from "node:test";
import assert from "node:assert/strict";
import {
  validateOfficialSolutionAgainstClues,
  normalizePastedGridString,
  findGridConflictDetails,
  parseSolutionsImport,
  computeMatchResults,
  GRAND_PRIZE_USD,
  BOOK_OWNER_PER_PUZZLE_USD,
} from "../src/lib/admin/matching.ts";

const SAMPLE_START =
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079";
const SAMPLE_SOLUTION =
  "534678912672195348198342567859761423426853791713924856961537284287419635345286179";

test("validateOfficialSolutionAgainstClues accepts valid complete solution keeping clues", () => {
  const res = validateOfficialSolutionAgainstClues({
    startingGrid: SAMPLE_START,
    solutionGrid: SAMPLE_SOLUTION,
  });
  assert.equal(res.ok, true);
});

test("validateOfficialSolutionAgainstClues rejects altered clue or incomplete grid", () => {
  const altered = "4" + SAMPLE_SOLUTION.slice(1);
  const resAltered = validateOfficialSolutionAgainstClues({
    startingGrid: SAMPLE_START,
    solutionGrid: altered,
  });
  assert.equal(resAltered.ok, false);

  const incomplete = "0" + SAMPLE_SOLUTION.slice(1);
  const resIncomplete = validateOfficialSolutionAgainstClues({
    startingGrid: SAMPLE_START,
    solutionGrid: incomplete,
  });
  assert.equal(resIncomplete.ok, false);
});

test("parseSolutionsImport parses JSON and CSV formats", () => {
  const jsonText = JSON.stringify([
    { puzzleNumber: 1, startingGrid: SAMPLE_START, solutionGrid: SAMPLE_SOLUTION },
  ]);
  const jRes = parseSolutionsImport(jsonText, "json");
  assert.equal(jRes.ok, true);
  if (jRes.ok) {
    assert.equal(jRes.rows.length, 1);
    assert.equal(jRes.rows[0].puzzleNumber, 1);
  }

  const csvText = `puzzle_number,starting_grid,solution_grid\n2,${SAMPLE_START},${SAMPLE_SOLUTION}`;
  const cRes = parseSolutionsImport(csvText, "csv");
  assert.equal(cRes.ok, true);
  if (cRes.ok) {
    assert.equal(cRes.rows.length, 1);
    assert.equal(cRes.rows[0].puzzleNumber, 2);
  }
});

test("computeMatchResults calculates book owner per-puzzle prizes and free player grand prize eligibility", () => {
  const solutionsByNumber = new Map();
  for (let i = 1; i <= 100; i++) {
    solutionsByNumber.set(i, SAMPLE_SOLUTION);
  }

  const bookOwnerSubmissions = [
    { puzzleNumber: 1, currentGrid: SAMPLE_SOLUTION, status: "submitted" },
    { puzzleNumber: 2, currentGrid: SAMPLE_SOLUTION, status: "submitted" },
    { puzzleNumber: 3, currentGrid: "1".repeat(81), status: "submitted" },
  ];

  const freePartialSubmissions = [
    { puzzleNumber: 1, currentGrid: SAMPLE_SOLUTION, status: "submitted" },
  ];

  const freeAll100Submissions = Array.from({ length: 100 }, (_, i) => ({
    puzzleNumber: i + 1,
    currentGrid: SAMPLE_SOLUTION,
    status: "submitted",
  }));

  const { winners, totalSubmissionsChecked } = computeMatchResults({
    solutionsByNumber,
    players: [
      {
        userId: "u1",
        email: "book@example.com",
        fullName: "Book Owner",
        role: "book_owner",
        bookProofStatus: "approved",
        submissions: bookOwnerSubmissions,
      },
      {
        userId: "u2",
        email: "free-partial@example.com",
        fullName: "Free Partial",
        role: "free_player",
        bookProofStatus: "not_uploaded",
        submissions: freePartialSubmissions,
      },
      {
        userId: "u3",
        email: "free-100@example.com",
        fullName: "Free Champion",
        role: "free_player",
        bookProofStatus: "not_uploaded",
        submissions: freeAll100Submissions,
      },
    ],
  });

  assert.equal(totalSubmissionsChecked, 104);
  assert.equal(winners.length, 2);

  // Champion sorted first
  assert.equal(winners[0].userId, "u3");
  assert.equal(winners[0].grandPrizeEligible, true);
  assert.equal(winners[0].totalPrizeUsd, GRAND_PRIZE_USD);

  // Book owner gets 2 * $1,000
  assert.equal(winners[1].userId, "u1");
  assert.equal(winners[1].matchedCount, 2);
  assert.equal(winners[1].perPuzzlePrizeUsd, 2 * BOOK_OWNER_PER_PUZZLE_USD);
  assert.equal(winners[1].totalPrizeUsd, 2 * BOOK_OWNER_PER_PUZZLE_USD);
});

test("normalizePastedGridString accepts dots and whitespace and rejects invalid length", () => {
  const dotted = SAMPLE_START.replace(/0/g, ".");
  assert.equal(normalizePastedGridString(`  ${dotted}\n`), SAMPLE_START);
  assert.equal(normalizePastedGridString("12345"), null);
  assert.equal(normalizePastedGridString("a".repeat(81)), null);
});

test("findGridConflictDetails highlights repeated digits in row/column/box", () => {
  assert.equal(findGridConflictDetails(SAMPLE_SOLUTION).firstMessage, null);
  const bad = SAMPLE_SOLUTION[1] + SAMPLE_SOLUTION.slice(1);
  const res = findGridConflictDetails(bad);
  assert.ok(res.firstMessage);
  assert.ok(res.conflictIndices.has(0));
  assert.ok(res.conflictIndices.has(1));
});

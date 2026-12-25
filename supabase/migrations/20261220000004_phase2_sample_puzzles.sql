-- Phase 2 (4/4): 3 Sample Puzzles & Official Solutions (replace later via scripts/import-puzzles.mjs)
-- Run this file fourth in the Supabase SQL Editor.

insert into public.puzzles (puzzle_number, title, starting_grid, difficulty, opens_at, closes_at)
values
  (
    1,
    'Puzzle 1',
    '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
    'easy',
    '2026-12-23T00:00:00+05:30',
    '2027-06-01T23:59:00+05:30'
  ),
  (
    2,
    'Puzzle 2',
    '000260701680070090190004500820100040004602900050003028009300074040050036703018000',
    'standard',
    '2026-12-23T00:00:00+05:30',
    '2027-06-01T23:59:00+05:30'
  ),
  (
    3,
    'Puzzle 3',
    '020608000580009700000040000370000500600000004008000013000020000009800036000306090',
    'hard',
    '2026-12-23T00:00:00+05:30',
    '2027-06-01T23:59:00+05:30'
  )
on conflict (puzzle_number) do update set
  title = excluded.title,
  starting_grid = excluded.starting_grid,
  difficulty = excluded.difficulty,
  opens_at = excluded.opens_at,
  closes_at = excluded.closes_at;

insert into public.official_solutions (puzzle_number, solution_grid)
values
  (1, '534678912672195348198342567859761423426853791713924856961537284287419635345286179'),
  (2, '435269781682571493197834562826195347374682915951743628519326874248957136763418259'),
  (3, '123678945584239761967145328372461589691583274458792613836924157219857436745316892')
on conflict (puzzle_number) do update set
  solution_grid = excluded.solution_grid;

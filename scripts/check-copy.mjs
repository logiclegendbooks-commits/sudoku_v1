import fs from "node:fs";
import path from "node:path";

const BANNED_TERMS = [
  "guaranteed",
  "you will win",
  "easy money",
  "chance",
  "probability",
];

const TARGET_DIR = path.join(process.cwd(), "src");
const ALLOWED_EXT = new Set([".ts", ".tsx", ".md", ".mdx", ".json"]);
const IGNORE_FILES = new Set(["copy-rules.ts"]);

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (ALLOWED_EXT.has(path.extname(entry.name)) && !IGNORE_FILES.has(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

const files = fs.existsSync(TARGET_DIR) ? walk(TARGET_DIR) : [];
const violations = [];

for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const lower = line.toLowerCase();
    for (const term of BANNED_TERMS) {
      const regex = new RegExp(`\\b${term.replace(/\s+/g, "\\s+")}\\b`, "i");
      if (regex.test(lower)) {
        violations.push({
          file: path.relative(process.cwd(), file),
          line: idx + 1,
          term,
        });
      }
    }
  });
}

if (violations.length > 0) {
  console.error("Copy rule violations found:");
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} -> banned term "${v.term}"`);
  }
  process.exit(1);
}

console.log(`Copy check passed across ${files.length} files.`);

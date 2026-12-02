#!/usr/bin/env node
// Prints the summary of one run: node evals/summarize.mjs [evals/tool-use/baseline]

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { format, summarize } from "./lib/summary.mjs";

const dir = process.argv[2] ?? "evals/tool-use/baseline";

function lines(file) {
  const path = join(dir, file);
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
}

const rows = lines("results.jsonl");
const errors = lines("errors.jsonl");
if (!rows.length && !errors.length) {
  console.error(`Nothing to summarize in ${dir}. Run the eval first: npm run eval -- --reps 3`);
  process.exit(1);
}
console.log(format(summarize(rows, errors)));

#!/usr/bin/env node
// Writes evals/CASES.md, the cases as something a person can read through:
// node evals/print-cases.mjs

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cases from "./cases.mjs";

/** A fence longer than any run of backticks in the text, so the text cannot close it. */
function fenced(text) {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}text\n${text}\n${fence}`;
}

function describe(check) {
  switch (check.type) {
    case "called": return `calls \`${check.tool}\`${check.times ? ` exactly ${check.times} time(s)` : ""}`;
    case "not_called": return check.tool ? `does not call \`${check.tool}\`` : "calls no tool";
    case "arg_matches": return `\`${check.tool}.${check.arg}\` matches \`/${check.pattern}/i\``;
    case "arg_equals": return `\`${check.tool}.${check.arg}\` is \`${JSON.stringify(check.value)}\``;
    case "arg_absent": return `\`${check.tool}.${check.arg}\` is left out`;
    case "arg_quotes_user": return `\`${check.tool}.${check.arg}\` quotes the user's last message`;
    case "same_step": return `${check.tools.map((t) => `\`${t}\``).join(", ")} in the same model turn`;
    case "answer_matches": return `the final answer matches \`/${check.pattern}/i\``;
    default: return check.type;
  }
}

const wantsACall = (c) => c.checks.some((check) => check.type === "called");

const out = [
  "# Tool-use eval cases",
  "",
  "Generated from `cases.mjs` by `node evals/print-cases.mjs`. Edit the cases there.",
  "",
  `${cases.length} cases: ${cases.filter(wantsACall).length} want at least one tool call, ${cases.filter((c) => !wantsACall(c)).length} want a tool left alone.`,
  "",
  "| Case | Tags | Checks |",
  "|---|---|---|",
  ...cases.map((c) => `| [${c.id}](#${c.id}) | ${c.tags.join(", ")} | ${c.checks.length} |`),
  ""
];

for (const c of cases) {
  out.push(`## ${c.id}`, "", c.why, "");
  if (c.state) out.push(`Starting state: \`${JSON.stringify(c.state)}\``, "");
  for (const m of c.messages) out.push(`**${m.role}**`, "", fenced(m.content), "");
  out.push("Checks:", "", ...c.checks.map((check) => `- \`${check.id}\`: ${describe(check)}`), "");
}

const target = fileURLToPath(new URL("./CASES.md", import.meta.url));
writeFileSync(target, out.join("\n"));
console.log(`wrote ${target} (${cases.length} cases)`);

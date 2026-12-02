// Turns the rows of a run into the numbers worth reading: the pass rate with an
// interval, the same by category and by metric, and which cases failed on what.

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (x) => `${Math.round(x * 100)}%`;

const Z = 1.96;

/** Wilson score interval for a rate p seen over n cases. Unlike mean ± sd, it has width at 0% and 100%. */
function wilson(p, n) {
  const z2 = Z * Z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return [centre - half, centre + half];
}

/**
 * Mean with a 95% interval over cases: the wider of the normal approximation
 * and the Wilson interval, clipped to 0..1. When every case passes, the spread
 * between cases is zero, and only Wilson still says how little n cases prove.
 */
function interval(values) {
  const n = values.length;
  const m = mean(values);
  const sd = n > 1 ? Math.sqrt(values.reduce((a, v) => a + (v - m) ** 2, 0) / (n - 1)) : 0;
  const half = (Z * sd) / Math.sqrt(n);
  const [lo, hi] = wilson(m, n);
  return { mean: m, lo: Math.max(0, Math.min(lo, m - half)), hi: Math.min(1, Math.max(hi, m + half)) };
}

/** Check ids named in a grader explanation: "failed: id (detail); id (detail)". */
function failedChecks(explanation) {
  return [...String(explanation ?? "").matchAll(/(?:^failed: |; )([a-z0-9-]+) \(/g)].map((m) => m[1]);
}

/**
 * `rows` are results.jsonl lines, `errors` are errors.jsonl lines.
 * Reps of a case are averaged first, so every case weighs the same.
 */
export function summarize(rows, errors = []) {
  const scored = rows.filter((r) => r.status == null || r.status === "ok");
  const byCase = new Map();
  for (const r of scored) {
    if (!byCase.has(r.prompt_id)) byCase.set(r.prompt_id, []);
    byCase.get(r.prompt_id).push(r);
  }
  const cases = [...byCase].map(([id, reps]) => ({
    id,
    category: reps[0].tags?.[0] ?? "uncategorized",
    pass: mean(reps.map((r) => r.grade.pass)),
    reps
  }));

  const categories = [];
  for (const category of new Set(cases.map((c) => c.category))) {
    const own = cases.filter((c) => c.category === category);
    categories.push({ category, cases: own.length, pass: mean(own.map((c) => c.pass)) });
  }

  const metrics = {};
  const ids = new Set(scored.flatMap((r) => Object.keys(r.grade)).filter((id) => id !== "pass"));
  for (const id of ids) {
    const perCase = cases
      .map((c) => c.reps.map((r) => r.grade[id]).filter((v) => typeof v === "number"))
      .filter((values) => values.length)
      .map(mean);
    metrics[id] = { mean: mean(perCase), cases: perCase.length };
  }

  const failing = cases
    .filter((c) => c.pass < 1)
    .sort((a, b) => a.pass - b.pass || a.id.localeCompare(b.id))
    .map((c) => {
      const checks = {};
      for (const r of c.reps.filter((r) => !r.grade.pass)) {
        for (const id of failedChecks(r.explanation?.pass)) checks[id] = (checks[id] ?? 0) + 1;
      }
      return { id: c.id, category: c.category, pass: c.pass, checks };
    });

  const billed = [...rows, ...errors].map((r) => r.usage).filter(Boolean);
  return {
    models: [...new Set(rows.map((r) => r.model).filter(Boolean))].sort(),
    cases: cases.length,
    reps: rows.length ? Math.max(...rows.map((r) => r.rep ?? 0)) + 1 : 0,
    graded: scored.length,
    truncated: rows.filter((r) => r.status === "truncated").length,
    refused: rows.filter((r) => r.refused === 1).length,
    errors: errors.length,
    pass: cases.length ? interval(cases.map((c) => c.pass)) : null,
    categories,
    metrics,
    failing,
    usage: {
      input_tokens: billed.reduce((a, u) => a + (u.input_tokens ?? 0), 0),
      output_tokens: billed.reduce((a, u) => a + (u.output_tokens ?? 0), 0)
    }
  };
}

export function format(s) {
  if (!s.pass) return `No graded rows yet (${s.errors} failed attempt(s) in errors.jsonl).`;
  const table = (title, value, items) => [
    "",
    `${title.padEnd(26)}cases  ${value}`,
    ...items.map(([name, n, x]) => `${name.padEnd(26)}${String(n).padStart(5)}  ${pct(x).padStart(4)}`)
  ];
  const lines = [
    `Tool-use eval: ${s.cases} cases x ${s.reps} rep(s), ${s.models.join(", ")}`,
    `Every check passed: ${pct(s.pass.mean)} of the time (95% interval ${pct(s.pass.lo)} to ${pct(s.pass.hi)} over ${s.cases} cases)`,
    ...table("By category", "pass", s.categories.map((c) => [c.category, c.cases, c.pass])),
    ...table("By metric", "mean", Object.entries(s.metrics).map(([id, m]) => [id, m.cases, m.mean]))
  ];
  if (s.failing.length) {
    lines.push("", "Not always passing, worst first");
    for (const f of s.failing) {
      const checks = Object.entries(f.checks).map(([id, n]) => `${id} x${n}`).join(", ");
      lines.push(`  ${f.id.padEnd(36)}${pct(f.pass).padStart(4)}  ${checks}`);
    }
  }
  lines.push(
    "",
    `Rows: ${s.graded} graded, ${s.truncated} truncated, ${s.refused} refused, ${s.errors} failed attempt(s).`,
    `Tokens: ${s.usage.input_tokens.toLocaleString("en-US")} in, ${s.usage.output_tokens.toLocaleString("en-US")} out.`
  );
  return lines.join("\n");
}

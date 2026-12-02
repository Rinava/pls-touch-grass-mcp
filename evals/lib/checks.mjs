// Grading for the tool-use eval: plain code over what a run left behind.
//
// A run is { calls, final_text, last_user, refused }.
// A case lists checks; each check belongs to one metric, and a metric's score is
// the share of its checks that passed. `pass` is 1 only when every check that
// applies passed.

/** Which metric a check type counts toward unless the check says otherwise. */
const METRIC_OF = {
  called: "selection",
  not_called: "selection",
  arg_matches: "arguments",
  arg_equals: "arguments",
  arg_absent: "arguments",
  arg_quotes_user: "arguments",
  same_step: "parallel",
  answer_matches: "answer"
};

export const CHECK_TYPES = Object.keys(METRIC_OF);
export const METRICS = ["selection", "arguments", "parallel", "answer"];

// Whitespace and typographic quotes are not what "verbatim" is about.
function squash(s) {
  return String(s).normalize("NFC").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * One check against one run. Returns { ok, detail } where ok is true, false, or
 * null when the check does not apply (an argument check for a tool that was
 * never called: the miss is already counted by the `called` check beside it).
 */
function evaluate(check, run) {
  const callsOf = (tool) => run.calls.filter((c) => c.name === tool);
  switch (check.type) {
    case "called": {
      const n = callsOf(check.tool).length;
      if (check.times != null) return { ok: n === check.times, detail: `${check.tool} called ${n} time(s), wanted ${check.times}` };
      return { ok: n > 0, detail: n > 0 ? `${check.tool} called` : `${check.tool} was not called` };
    }
    case "not_called": {
      const hits = check.tool ? callsOf(check.tool) : run.calls;
      const names = [...new Set(hits.map((c) => c.name))].join(", ");
      return { ok: hits.length === 0, detail: hits.length ? `called ${names}` : "no call" };
    }
    case "arg_matches": {
      const calls = callsOf(check.tool);
      if (!calls.length) return { ok: null, detail: `${check.tool} was not called` };
      const re = new RegExp(check.pattern, "i");
      const values = calls.map((c) => c.input?.[check.arg]);
      return { ok: values.some((v) => typeof v === "string" && re.test(v)), detail: `${check.arg} was ${JSON.stringify(values)}` };
    }
    case "arg_equals": {
      const calls = callsOf(check.tool);
      if (!calls.length) return { ok: null, detail: `${check.tool} was not called` };
      const values = calls.map((c) => c.input?.[check.arg]);
      return { ok: values.some((v) => same(v, check.value)), detail: `${check.arg} was ${JSON.stringify(values)}, wanted ${JSON.stringify(check.value)}` };
    }
    case "arg_absent": {
      const calls = callsOf(check.tool);
      if (!calls.length) return { ok: null, detail: `${check.tool} was not called` };
      const given = calls.map((c) => c.input?.[check.arg]).filter((v) => v != null && v !== "");
      return { ok: given.length === 0, detail: given.length ? `${check.arg} was ${JSON.stringify(given)}` : `${check.arg} left out` };
    }
    case "arg_quotes_user": {
      const calls = callsOf(check.tool);
      if (!calls.length) return { ok: null, detail: `${check.tool} was not called` };
      const said = squash(run.last_user);
      const values = calls.map((c) => c.input?.[check.arg]);
      const ok = values.some((v) => typeof v === "string" && squash(v).length >= 8 && said.includes(squash(v)));
      return { ok, detail: `${check.arg} was ${JSON.stringify(values)}` };
    }
    case "same_step": {
      const steps = check.tools.map((tool) => new Set(callsOf(tool).map((c) => c.step)));
      if (steps.some((s) => s.size === 0)) return { ok: null, detail: "not all of them were called" };
      const shared = [...steps[0]].filter((step) => steps.every((s) => s.has(step)));
      return { ok: shared.length > 0, detail: shared.length ? `together in step ${shared[0]}` : `split across steps: ${run.calls.map((c) => `${c.name}@${c.step}`).join(", ")}` };
    }
    case "answer_matches": {
      const ok = new RegExp(check.pattern, "i").test(run.final_text ?? "");
      return { ok, detail: ok ? `answer matches /${check.pattern}/` : `answer does not match /${check.pattern}/` };
    }
    default:
      throw new Error(`unknown check type: ${check.type}`);
  }
}

/**
 * Grade one run against a case's checks.
 * Returns { grade: { pass, selection?, arguments?, parallel?, answer? }, explanation, results }.
 * A metric with no applicable check is left out of `grade`, not scored as 0 or 1.
 */
export function grade(checks, run) {
  const results = checks.map((check) => ({
    id: check.id,
    metric: check.metric ?? METRIC_OF[check.type],
    ...evaluate(check, run)
  }));
  const out = {};
  for (const metric of METRICS) {
    const scored = results.filter((r) => r.metric === metric && r.ok !== null);
    if (scored.length) out[metric] = scored.filter((r) => r.ok).length / scored.length;
  }
  const failed = results.filter((r) => r.ok === false);
  const pass = !run.refused && failed.length === 0 ? 1 : 0;
  const why = run.refused
    ? "the model refused the request"
    : failed.length
      ? `failed: ${failed.map((r) => `${r.id} (${r.detail})`).join("; ")}`
      : `all ${results.length} checks passed`;
  return { grade: { pass, ...out }, explanation: { pass: why }, results };
}

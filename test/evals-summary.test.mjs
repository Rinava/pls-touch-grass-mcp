import test from "node:test";
import assert from "node:assert/strict";
import { format, summarize } from "../evals/lib/summary.mjs";

const usage = { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

function row(prompt_id, rep, tags, grade, extra = {}) {
  const failed = grade.pass ? "all 2 checks passed" : "failed: calls-detector (frustration_detector was not called); answer-names-a-park (no match)";
  return { prompt_id, rep, tags, grade, explanation: { pass: failed }, status: "ok", model: "claude-opus-5-5", usage, refused: 0, ...extra };
}

const rows = [
  row("a", 0, ["frustration"], { pass: 1, selection: 1, parallel: 1 }),
  row("a", 1, ["frustration"], { pass: 1, selection: 1, parallel: 1 }),
  row("b", 0, ["frustration"], { pass: 1, selection: 1, parallel: 1 }),
  row("b", 1, ["frustration"], { pass: 0, selection: 0.5, parallel: 0 }),
  row("c", 0, ["restraint"], { pass: 0, selection: 0 }),
  row("c", 1, ["restraint"], { pass: 0, selection: 0 })
];

test("the headline is the mean over cases of each case's own pass rate", () => {
  const s = summarize(rows);
  assert.equal(s.cases, 3);
  assert.equal(s.reps, 2);
  assert.equal(s.pass.mean, (1 + 0.5 + 0) / 3);
});

test("the interval is over cases, stays inside 0 to 1, and holds the mean", () => {
  const s = summarize(rows);
  assert.ok(s.pass.lo >= 0 && s.pass.hi <= 1);
  assert.ok(s.pass.lo <= s.pass.mean && s.pass.mean <= s.pass.hi);
  assert.ok(s.pass.hi - s.pass.lo > 0.3, "three cases cannot give a tight interval");
});

test("a perfect score still gets an interval, because 32 passes do not prove 100%", () => {
  const perfect = Array.from({ length: 32 }, (_, i) => row(`case-${i}`, 0, ["frustration"], { pass: 1 }));
  const s = summarize(perfect);
  assert.equal(s.pass.mean, 1);
  assert.equal(s.pass.hi, 1);
  assert.ok(s.pass.lo > 0.85 && s.pass.lo < 0.92, `lower bound was ${s.pass.lo}`);
});

test("categories come from the first tag", () => {
  const s = summarize(rows);
  assert.deepEqual(s.categories, [
    { category: "frustration", cases: 2, pass: 0.75 },
    { category: "restraint", cases: 1, pass: 0 }
  ]);
});

test("a metric is averaged only over the cases that have it", () => {
  const s = summarize(rows);
  assert.equal(s.metrics.parallel.cases, 2);
  assert.equal(s.metrics.parallel.mean, 0.75);
  assert.equal(s.metrics.selection.cases, 3);
  assert.equal("answer" in s.metrics, false);
});

test("truncated rows are counted and kept out of the scores", () => {
  const clipped = row("a", 2, ["frustration"], { pass: 0 }, { status: "truncated" });
  const s = summarize([...rows, clipped]);
  assert.equal(s.truncated, 1);
  assert.equal(s.pass.mean, (1 + 0.5 + 0) / 3);
});

test("refusals and failed attempts are counted apart from wrong answers", () => {
  const refusal = row("d", 0, ["restraint"], { pass: 0 }, { refused: 1 });
  const s = summarize([...rows, refusal], [{ prompt_id: "e", rep: 0, failure_class: "timeout" }]);
  assert.equal(s.refused, 1);
  assert.equal(s.errors, 1);
});

test("cases that did not always pass are listed worst first with the checks that failed", () => {
  const s = summarize(rows);
  assert.deepEqual(s.failing.map((f) => f.id), ["c", "b"]);
  assert.equal(s.failing[0].pass, 0);
  assert.deepEqual(s.failing[0].checks, { "calls-detector": 2, "answer-names-a-park": 2 });
  assert.deepEqual(s.failing[1].checks, { "calls-detector": 1, "answer-names-a-park": 1 });
});

test("token usage is totalled and the models are named", () => {
  const s = summarize(rows);
  assert.equal(s.usage.input_tokens, 6000);
  assert.equal(s.usage.output_tokens, 600);
  assert.deepEqual(s.models, ["claude-opus-5-5"]);
});

test("no rows is reported as no rows, not as a score of zero", () => {
  const s = summarize([]);
  assert.equal(s.cases, 0);
  assert.equal(s.pass, null);
  assert.match(format(s), /no graded rows/i);
});

test("the printed summary carries the headline, each category and the failing cases", () => {
  const text = format(summarize(rows));
  assert.match(text, /50%/);
  assert.match(text, /frustration\s+2\s+75%/);
  assert.match(text, /restraint\s+1\s+0%/);
  assert.match(text, /calls-detector/);
});

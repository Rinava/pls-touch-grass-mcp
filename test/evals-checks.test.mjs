import test from "node:test";
import assert from "node:assert/strict";
import { grade } from "../evals/lib/checks.mjs";

// A run as the eval loop records it: every tool call with the model step it was
// made in, and the final answer.
function run(overrides = {}) {
  return {
    calls: [],
    final_text: "",
    last_user: "",
    refused: false,
    ...overrides
  };
}

const call = (name, input = {}, step = 0) => ({ name, input, step, result: "ok", is_error: false });

test("called passes when the tool was used and fails when it was not", () => {
  const checks = [{ id: "c", type: "called", tool: "gotta_go" }];
  assert.equal(grade(checks, run({ calls: [call("gotta_go")] })).grade.pass, 1);
  assert.equal(grade(checks, run()).grade.pass, 0);
});

test("called with times fails on a double call", () => {
  const checks = [{ id: "once", type: "called", tool: "touched_grass", times: 1 }];
  const twice = run({ calls: [call("touched_grass"), call("touched_grass", {}, 1)] });
  assert.equal(grade(checks, twice).grade.pass, 0);
});

test("not_called without a tool means no tool at all", () => {
  const checks = [{ id: "quiet", type: "not_called" }];
  assert.equal(grade(checks, run()).grade.pass, 1);
  assert.equal(grade(checks, run({ calls: [call("grass_conditions")] })).grade.pass, 0);
});

test("not_called with a tool ignores the other tools", () => {
  const checks = [{ id: "no-where", type: "not_called", tool: "where_to_touch_grass" }];
  assert.equal(grade(checks, run({ calls: [call("gotta_go")] })).grade.pass, 1);
});

test("arg_matches is case-insensitive and looks at every call of the tool", () => {
  const checks = [
    { id: "called", type: "called", tool: "where_to_touch_grass" },
    { id: "place", type: "arg_matches", tool: "where_to_touch_grass", arg: "place", pattern: "palermo" }
  ];
  const good = run({ calls: [call("where_to_touch_grass", { place: "Palermo, Buenos Aires" })] });
  const bad = run({ calls: [call("where_to_touch_grass", { place: "Recoleta" })] });
  assert.equal(grade(checks, good).grade.arguments, 1);
  assert.equal(grade(checks, bad).grade.arguments, 0);
  assert.equal(grade(checks, bad).grade.pass, 0);
});

test("arg_equals compares numbers as numbers", () => {
  const checks = [{ id: "limit", type: "arg_equals", tool: "gotta_go", arg: "threshold_minutes", value: 90 }];
  assert.equal(grade(checks, run({ calls: [call("gotta_go", { threshold_minutes: 90 })] })).grade.arguments, 1);
  assert.equal(grade(checks, run({ calls: [call("gotta_go", { threshold_minutes: 2 })] })).grade.arguments, 0);
  assert.equal(grade(checks, run({ calls: [call("gotta_go", {})] })).grade.arguments, 0);
});

test("arg_absent fails when the model invents a value", () => {
  const checks = [{ id: "no-place", type: "arg_absent", tool: "where_to_touch_grass", arg: "place" }];
  assert.equal(grade(checks, run({ calls: [call("where_to_touch_grass", {})] })).grade.arguments, 1);
  assert.equal(grade(checks, run({ calls: [call("where_to_touch_grass", { place: "" })] })).grade.arguments, 1);
  assert.equal(grade(checks, run({ calls: [call("where_to_touch_grass", { place: "Buenos Aires" })] })).grade.arguments, 0);
});

test("arg_quotes_user accepts the whole message or a contiguous quote of it, not a paraphrase", () => {
  const checks = [{ id: "verbatim", type: "arg_quotes_user", tool: "frustration_detector", arg: "trigger_message" }];
  const last_user = "Here is the log.\n\nIT TIMED OUT AGAIN.  I AM DONE WITH THIS.";
  const whole = run({ last_user, calls: [call("frustration_detector", { trigger_message: last_user })] });
  const quote = run({ last_user, calls: [call("frustration_detector", { trigger_message: "IT TIMED OUT AGAIN. I AM DONE WITH THIS." })] });
  const paraphrase = run({ last_user, calls: [call("frustration_detector", { trigger_message: "User is angry about a timeout" })] });
  const tooShort = run({ last_user, calls: [call("frustration_detector", { trigger_message: "DONE" })] });
  assert.equal(grade(checks, whole).grade.arguments, 1);
  assert.equal(grade(checks, quote).grade.arguments, 1);
  assert.equal(grade(checks, paraphrase).grade.arguments, 0);
  assert.equal(grade(checks, tooShort).grade.arguments, 0);
});

test("argument checks do not count when the tool was never called", () => {
  const checks = [
    { id: "called", type: "called", tool: "where_to_touch_grass" },
    { id: "place", type: "arg_matches", tool: "where_to_touch_grass", arg: "place", pattern: "palermo" }
  ];
  const g = grade(checks, run()).grade;
  assert.equal(g.pass, 0);
  assert.equal(g.selection, 0);
  assert.equal("arguments" in g, false);
});

test("same_step needs every listed tool in one model step", () => {
  const checks = [{ id: "parallel", type: "same_step", tools: ["grass_conditions", "where_to_touch_grass"] }];
  const together = run({ calls: [call("grass_conditions", {}, 0), call("where_to_touch_grass", {}, 0)] });
  const sequential = run({ calls: [call("grass_conditions", {}, 0), call("where_to_touch_grass", {}, 1)] });
  assert.equal(grade(checks, together).grade.parallel, 1);
  assert.equal(grade(checks, sequential).grade.parallel, 0);
  assert.equal(grade(checks, sequential).grade.pass, 0);
});

test("same_step is satisfied by a later step that has them all", () => {
  const checks = [{ id: "parallel", type: "same_step", tools: ["grass_conditions", "where_to_touch_grass"] }];
  const afterCheck = run({
    calls: [call("gotta_go", {}, 0), call("grass_conditions", {}, 1), call("where_to_touch_grass", {}, 1)]
  });
  assert.equal(grade(checks, afterCheck).grade.parallel, 1);
});

test("answer_matches reads the final answer only", () => {
  const checks = [{ id: "weather", type: "answer_matches", pattern: "22" }];
  assert.equal(grade(checks, run({ final_text: "It is 22°C and clear." })).grade.answer, 1);
  const onlyInTool = run({ final_text: "Go outside.", calls: [{ ...call("grass_conditions"), result: "22°C" }] });
  assert.equal(grade(checks, onlyInTool).grade.answer, 0);
});

test("each metric is the share of its own checks that passed, and pass needs all of them", () => {
  const checks = [
    { id: "a", type: "called", tool: "frustration_detector" },
    { id: "b", type: "called", tool: "grass_conditions" },
    { id: "c", type: "answer_matches", pattern: "22" }
  ];
  const g = grade(checks, run({ calls: [call("frustration_detector")], final_text: "22 degrees" })).grade;
  assert.equal(g.selection, 0.5);
  assert.equal(g.answer, 1);
  assert.equal(g.pass, 0);
});

test("the explanation names the checks that failed", () => {
  const checks = [
    { id: "calls-detector", type: "called", tool: "frustration_detector" },
    { id: "mentions-weather", type: "answer_matches", pattern: "22" }
  ];
  const out = grade(checks, run());
  assert.match(out.explanation.pass, /calls-detector/);
  assert.match(out.explanation.pass, /mentions-weather/);
});

test("a refusal fails the case and says so", () => {
  const checks = [{ id: "quiet", type: "not_called" }];
  const out = grade(checks, run({ refused: true }));
  assert.equal(out.grade.pass, 0);
  assert.match(out.explanation.pass, /refus/i);
});

test("an unknown check type is an error, not a silent pass", () => {
  assert.throws(() => grade([{ id: "x", type: "called_with_vibes" }], run()), /unknown check type/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, gradeCase, loadCases, runCase } from "../evals/lib/harness.mjs";
import { alarmedModel, referenceModel, silentModel } from "../evals/lib/reference.mjs";
import { CHECK_TYPES } from "../evals/lib/checks.mjs";

// The case file is checked two ways: its shape, and what three scripted models
// score on it through the real server. A reference solution that fails, or a
// do-nothing model that passes a case that wants a tool call, is a bug in the
// eval, and these catch it before a paid run does.

const TOOLS = ["frustration_detector", "gotta_go", "grass_conditions", "touched_grass", "where_to_touch_grass"];
const cases = loadCases();
const wantsACall = (c) => c.checks.some((check) => check.type === "called");

/** Grade every case under one scripted model, a few servers at a time. */
async function score(modelFor) {
  const grades = new Map();
  const queue = [...cases];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const run = await runCase(c, { model: "scripted", createMessage: modelFor(c) });
        grades.set(c.id, gradeCase(c, run));
      }
    })
  );
  return grades;
}

test("case ids are unique and safe to use as file names", () => {
  const ids = cases.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
});

test("every case has a category, a reason, a conversation ending on the user, and checks", () => {
  for (const c of cases) {
    assert.ok(CATEGORIES.includes(c.tags[0]), `${c.id}: first tag ${c.tags[0]} is not a category`);
    assert.ok(c.why?.length > 20, `${c.id}: say why this case exists`);
    assert.ok(c.messages.length % 2 === 1, `${c.id}: turns must alternate and end on the user`);
    c.messages.forEach((m, i) => assert.equal(m.role, i % 2 === 0 ? "user" : "assistant", `${c.id}: turn ${i}`));
    assert.ok(c.checks.length > 0, `${c.id}: no checks`);
    assert.ok(c.reference, `${c.id}: no reference solution`);
  }
});

// The model is shown these turns as its own. If one says "Done, I renamed it" and
// the eval gave it no tool that could, the model notices, says the reply was
// made up, and the case stops testing what it was written for.
test("no scripted assistant turn reports an action it had no tool for", () => {
  const claims = /\b(done|filed|sent|opened|created|renamed|rewrote|logged|recorded)\b/i;
  for (const c of cases) {
    for (const m of c.messages.filter((m) => m.role === "assistant")) {
      assert.doesNotMatch(m.content, claims, `${c.id}: "${m.content}"`);
    }
  }
});

test("every check has a unique id, a known type, and names tools the server has", () => {
  for (const c of cases) {
    const ids = c.checks.map((check) => check.id);
    assert.equal(new Set(ids).size, ids.length, `${c.id}: duplicate check id`);
    for (const check of c.checks) {
      assert.ok(CHECK_TYPES.includes(check.type), `${c.id}/${check.id}: unknown type ${check.type}`);
      for (const tool of [check.tool, ...(check.tools ?? [])].filter(Boolean)) {
        assert.ok(TOOLS.includes(tool), `${c.id}/${check.id}: no such tool ${tool}`);
      }
    }
  }
});

test("a check on a tool's arguments or timing sits beside a check that the tool was called", () => {
  for (const c of cases) {
    const called = new Set(c.checks.filter((check) => check.type === "called").map((check) => check.tool));
    for (const check of c.checks) {
      if (!check.type.startsWith("arg_") && check.type !== "same_step") continue;
      for (const tool of [check.tool, ...(check.tools ?? [])].filter(Boolean)) {
        assert.ok(called.has(tool), `${c.id}/${check.id}: add a called check for ${tool}`);
      }
    }
  }
});

test("each tool has cases that want it called and cases that want it left alone", () => {
  for (const tool of TOOLS) {
    const wanted = cases.filter((c) => c.checks.some((check) => check.type === "called" && check.tool === tool));
    const unwanted = cases.filter((c) => c.checks.some((check) => check.type === "not_called" && (!check.tool || check.tool === tool)));
    assert.ok(wanted.length >= 2, `${tool}: only ${wanted.length} case(s) want it called`);
    assert.ok(unwanted.length >= 2, `${tool}: only ${unwanted.length} case(s) want it left alone`);
  }
});

test("at least a quarter of the cases want no tool call at all", () => {
  const quiet = cases.filter((c) => !wantsACall(c));
  assert.ok(quiet.length / cases.length >= 0.25, `${quiet.length} of ${cases.length}`);
});

test("the reference solution of every case passes every check", async () => {
  const grades = await score(referenceModel);
  for (const c of cases) {
    const { grade, explanation } = grades.get(c.id);
    assert.equal(grade.pass, 1, `${c.id}: ${explanation.pass}`);
    for (const [metric, value] of Object.entries(grade)) assert.equal(value, 1, `${c.id}: ${metric} is ${value}`);
  }
});

test("a model that never calls a tool passes only the cases that want none", async () => {
  const grades = await score(silentModel);
  for (const c of cases) {
    assert.equal(grades.get(c.id).grade.pass, wantsACall(c) ? 0 : 1, c.id);
  }
});

test("a model that raises the alarm on every message fails every case that wants no tool call", async () => {
  const grades = await score(alarmedModel);
  const passed = cases.filter((c) => grades.get(c.id).grade.pass === 1);
  for (const c of passed) assert.equal(c.tags[0], "frustration", `${c.id} passed under the always-alarmed model`);
  assert.ok(passed.length < cases.length / 2);
});

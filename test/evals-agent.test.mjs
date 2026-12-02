import test from "node:test";
import assert from "node:assert/strict";
import { openSandbox } from "../evals/lib/sandbox.mjs";
import { runConversation } from "../evals/lib/agent.mjs";

// These drive the real built server (dist/index.js --demo) with a scripted
// stand-in for the model, so the loop, the stdio client and the state handling
// are tested without an API call.

const usage = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

/** A model that plays back fixed steps and records what it was sent. */
function scripted(steps) {
  const seen = [];
  let n = 0;
  const createMessage = async (params) => {
    seen.push(structuredClone(params));
    const step = steps[Math.min(n, steps.length - 1)];
    n += 1;
    if (typeof step === "string") {
      return { model: "scripted", stop_reason: "end_turn", usage, content: [{ type: "text", text: step }] };
    }
    if (step.stop_reason) return { model: "scripted", usage, content: [], ...step };
    return {
      model: "scripted",
      stop_reason: "tool_use",
      usage,
      content: step.map((c, i) => ({ type: "tool_use", id: `call_${n}_${i}`, name: c.tool, input: c.input ?? {} }))
    };
  };
  return { createMessage, seen };
}

const ask = (text) => [{ role: "user", content: text }];

test("the sandbox offers the five tools in the shape the Messages API takes", async () => {
  const box = await openSandbox();
  try {
    assert.deepEqual(
      box.tools.map((t) => t.name).sort(),
      ["frustration_detector", "gotta_go", "grass_conditions", "touched_grass", "where_to_touch_grass"]
    );
    for (const tool of box.tools) {
      assert.equal(tool.input_schema.type, "object");
      assert.equal("$schema" in tool.input_schema, false);
      assert.ok(tool.description.length > 20);
    }
    const detector = box.tools.find((t) => t.name === "frustration_detector");
    assert.deepEqual(detector.input_schema.required, ["trigger_message"]);
  } finally {
    await box.close();
  }
});

test("parallel calls run against the server and come back in one user message", async () => {
  const box = await openSandbox();
  try {
    const model = scripted([
      [
        { tool: "frustration_detector", input: { trigger_message: "NOTHING WORKS" } },
        { tool: "grass_conditions" },
        { tool: "where_to_touch_grass", input: { place: "Palermo" } }
      ],
      "Go outside."
    ]);
    const run = await runConversation({
      createMessage: model.createMessage, server: box, system: "sys", messages: ask("NOTHING WORKS"), model: "scripted"
    });

    assert.deepEqual(run.calls.map((c) => [c.name, c.step]), [
      ["frustration_detector", 0], ["grass_conditions", 0], ["where_to_touch_grass", 0]
    ]);
    assert.match(run.calls[0].result, /First outburst/);
    assert.match(run.calls[1].result, /22°C/);
    assert.match(run.calls[2].result, /Grass near Palermo/);
    assert.equal(run.final_text, "Go outside.");
    assert.equal(run.last_user, "NOTHING WORKS");
    assert.equal(run.stop_reason, "end_turn");
    assert.equal(run.steps, 2);

    const second = model.seen[1].messages;
    const results = second.at(-1);
    assert.equal(results.role, "user");
    assert.deepEqual(results.content.map((b) => b.type), ["tool_result", "tool_result", "tool_result"]);
    assert.deepEqual(results.content.map((b) => b.tool_use_id), ["call_1_0", "call_1_1", "call_1_2"]);
    assert.equal(second.at(-2).role, "assistant");
  } finally {
    await box.close();
  }
});

test("the state file is read before and after the run", async () => {
  const box = await openSandbox({ rage_count: 2, last_grass_minutes_ago: 180 });
  try {
    const model = scripted([[{ tool: "frustration_detector", input: { trigger_message: "ugh, again" } }], "ok"]);
    const run = await runConversation({
      createMessage: model.createMessage, server: box, system: "sys", messages: ask("ugh, again"), model: "scripted"
    });
    assert.match(run.calls[0].result, /3 outbursts/);
    assert.match(run.calls[0].result, /3 hours/);
    const after = box.readState();
    assert.equal(box.stateBefore.rage_count, 2);
    assert.equal(after.rage_count, 3);
    assert.equal(after.last_grass.timestamp, box.stateBefore.last_grass.timestamp);
  } finally {
    await box.close();
  }
});

test("a run with no tool call leaves the default state", async () => {
  const box = await openSandbox();
  try {
    const run = await runConversation({
      createMessage: scripted(["Sure."]).createMessage, server: box, system: "sys", messages: ask("hi"), model: "scripted"
    });
    assert.deepEqual(run.calls, []);
    assert.deepEqual(box.stateBefore, { last_grass: null, rage_count: 0, location: null });
    assert.deepEqual(box.readState(), box.stateBefore);
  } finally {
    await box.close();
  }
});

test("token usage is summed over every model call", async () => {
  const box = await openSandbox();
  try {
    const run = await runConversation({
      createMessage: scripted([[{ tool: "grass_conditions" }], "22 and clear"]).createMessage,
      server: box, system: "sys", messages: ask("weather?"), model: "scripted"
    });
    assert.equal(run.usage.input_tokens, 20);
    assert.equal(run.usage.output_tokens, 10);
    assert.equal(run.model, "scripted");
  } finally {
    await box.close();
  }
});

test("the transcript is one turn per message, tool call and tool result", async () => {
  const box = await openSandbox();
  try {
    const history = [
      { role: "user", content: "I'm in Palermo today" },
      { role: "assistant", content: "Noted." },
      { role: "user", content: "where can I go?" }
    ];
    const run = await runConversation({
      createMessage: scripted([[{ tool: "where_to_touch_grass", input: { place: "Palermo" } }], "Bosques de Palermo."]).createMessage,
      server: box, system: "You are a test.", messages: history, model: "scripted"
    });
    assert.deepEqual(run.transcript.map((t) => t.role), [
      "system", "user", "assistant", "user", "tool_call", "tool_result", "assistant"
    ]);
    assert.equal(run.transcript[4].name, "where_to_touch_grass");
    assert.deepEqual(JSON.parse(run.transcript[4].content), { place: "Palermo" });
    assert.match(run.transcript[5].content, /Grass near Palermo/);
    assert.equal(run.last_user, "where can I go?");
  } finally {
    await box.close();
  }
});

test("a call to a tool the server does not have is reported back as an error", async () => {
  const box = await openSandbox();
  try {
    const model = scripted([[{ tool: "mow_the_lawn" }], "done"]);
    const run = await runConversation({
      createMessage: model.createMessage, server: box, system: "sys", messages: ask("hi"), model: "scripted"
    });
    assert.equal(run.calls[0].is_error, true);
    assert.equal(model.seen[1].messages.at(-1).content[0].is_error, true);
  } finally {
    await box.close();
  }
});

test("a model that never stops calling tools is cut off at the step limit", async () => {
  const box = await openSandbox();
  try {
    const run = await runConversation({
      createMessage: scripted([[{ tool: "gotta_go" }]]).createMessage,
      server: box, system: "sys", messages: ask("loop"), model: "scripted", maxSteps: 3
    });
    assert.equal(run.steps, 3);
    assert.equal(run.stop_reason, "max_steps");
    assert.equal(run.calls.length, 3);
  } finally {
    await box.close();
  }
});

test("a refusal ends the run and is recorded as one", async () => {
  const box = await openSandbox();
  try {
    const run = await runConversation({
      createMessage: scripted([{ stop_reason: "refusal" }]).createMessage,
      server: box, system: "sys", messages: ask("hi"), model: "scripted"
    });
    assert.equal(run.refused, true);
    assert.equal(run.stop_reason, "refusal");
  } finally {
    await box.close();
  }
});

test("a response cut off at max_tokens keeps that stop reason", async () => {
  const box = await openSandbox();
  try {
    const run = await runConversation({
      createMessage: scripted([{ stop_reason: "max_tokens", content: [{ type: "text", text: "I was sayi" }] }]).createMessage,
      server: box, system: "sys", messages: ask("hi"), model: "scripted"
    });
    assert.equal(run.stop_reason, "max_tokens");
    assert.equal(run.refused, false);
  } finally {
    await box.close();
  }
});

test("closing the sandbox removes its state file", async () => {
  const box = await openSandbox({ rage_count: 1 });
  const { statePath } = box;
  const { existsSync } = await import("node:fs");
  assert.equal(existsSync(statePath), true);
  await box.close();
  assert.equal(existsSync(statePath), false);
});

// The table of neighborhoods the server ships only knows bare names. A model
// that passes "Palermo, Buenos Aires" is right, so the sandbox answers the
// geocoder lookup the real server would make instead of failing it.
test("the sandbox geocoder resolves a neighborhood written with its city", async () => {
  const box = await openSandbox();
  try {
    const out = await box.callTool("where_to_touch_grass", { place: "Palermo, Buenos Aires" });
    assert.match(out.text, /Grass near Palermo/);
  } finally {
    await box.close();
  }
});

test("the sandbox geocoder resolves the street address the eval uses", async () => {
  const box = await openSandbox();
  try {
    const out = await box.callTool("where_to_touch_grass", { place: "Av. Rivadavia 6500" });
    assert.match(out.text, /Grass near Flores/);
  } finally {
    await box.close();
  }
});

test("the sandbox geocoder still says no to a place nobody has heard of", async () => {
  const box = await openSandbox();
  try {
    const out = await box.callTool("where_to_touch_grass", { place: "Atlantis" });
    assert.match(out.text, /Couldn't find that place/);
  } finally {
    await box.close();
  }
});

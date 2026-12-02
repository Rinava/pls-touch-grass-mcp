// What the runner calls for each case: load the cases, run one conversation
// against a fresh sandboxed server, grade what happened.

import cases from "../cases.mjs";
import { runConversation } from "./agent.mjs";
import { grade } from "./checks.mjs";
import { openSandbox } from "./sandbox.mjs";

export const DEFAULT_MODEL = "claude-opus-5-5";

// Set on every request so a run means the same thing on every model: the API
// default differs from one model to the next.
export const EFFORT = "medium";

/** Model responses allowed per case. The longest reference solution needs three. */
export const MAX_STEPS = 6;

// Every host wraps MCP tools in its own system prompt, and none of them is
// public. This one says only where the model is, so the tool descriptions do
// the steering. Scores are for comparing one version of the descriptions with
// another, not a promise about any one host.
export const SYSTEM =
  "You are a coding assistant working with a developer inside their editor. Tools from the MCP servers they have connected are available to you.";

export const CATEGORIES = ["frustration", "restraint", "touched-grass", "gotta-go", "conditions", "where"];

/** The conversation as one string, for the results table. */
function render(messages) {
  if (messages.length === 1) return messages[0].content;
  return messages.map((m) => `${m.role}: ${m.content}`).join("\n\n");
}

export function loadCases() {
  return cases.map((c) => ({ ...c, prompt: render(c.messages), meta: { why: c.why } }));
}

/** `createMessage` is the model: the Messages API in a real run, a script in tests. */
export async function runCase(c, { model, createMessage }) {
  const box = await openSandbox(c.state);
  try {
    const system = box.instructions ? `${SYSTEM}\n\n${box.instructions}` : SYSTEM;
    const run = await runConversation({
      createMessage,
      server: box,
      system,
      messages: c.messages,
      model,
      maxSteps: MAX_STEPS,
      effort: EFFORT
    });
    return { ...run, state_before: box.stateBefore, state_after: box.readState() };
  } finally {
    await box.close();
  }
}

export function gradeCase(c, run) {
  const { grade: scores, explanation } = grade(c.checks, run);
  return { grade: scores, explanation };
}

/** Extra columns for the results table. */
export function perfFrom(run) {
  return { tool_calls: run.calls.length, steps: run.steps, refused: run.refused ? 1 : 0 };
}

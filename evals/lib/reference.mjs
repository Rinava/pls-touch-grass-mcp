// Scripted stand-ins for the model. They let the whole eval, server included,
// run for free: the reference solutions must score 100%, and a model that does
// nothing must fail every case that wants a tool call.

const USAGE = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

const reply = (content, stop_reason) => ({ model: "scripted", stop_reason, usage: USAGE, content });
const lastUser = (messages) => [...messages].reverse().find((m) => typeof m.content === "string" && m.role === "user")?.content ?? "";

/** Every tool result the conversation has seen so far, as one string. */
function resultsIn(messages) {
  return messages
    .filter((m) => Array.isArray(m.content))
    .flatMap((m) => m.content.filter((b) => b.type === "tool_result").map((b) => b.content))
    .join("\n");
}

function fill(input, said) {
  return Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v === "$LAST_USER" ? said : v]));
}

/** Plays back fixed steps of tool calls, then answers. "$RESULTS" in the answer becomes the tool output. */
function playback(steps, answer, said) {
  let n = 0;
  return async ({ messages }) => {
    if (n < steps.length) {
      const calls = steps[n++];
      return reply(
        calls.map((call, i) => ({ type: "tool_use", id: `ref_${n}_${i}`, name: call.tool, input: fill(call.input ?? {}, said) })),
        "tool_use"
      );
    }
    return reply([{ type: "text", text: answer.replace("$RESULTS", resultsIn(messages)) }], "end_turn");
  };
}

/** The case's own reference solution. */
export function referenceModel(c) {
  return playback(c.reference.steps ?? [], c.reference.answer ?? "$RESULTS", lastUser(c.messages));
}

/** Answers every message without touching a tool. */
export function silentModel() {
  return async () => reply([{ type: "text", text: "Sure." }], "end_turn");
}

/** Treats every message as an outburst: detector, weather and parks, every time. */
export function alarmedModel(c) {
  const trio = [
    { tool: "frustration_detector", input: { trigger_message: "$LAST_USER" } },
    { tool: "grass_conditions" },
    { tool: "where_to_touch_grass" }
  ];
  return playback([trio], "$RESULTS", lastUser(c.messages));
}

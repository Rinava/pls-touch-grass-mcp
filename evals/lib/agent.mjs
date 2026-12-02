// The tool-use loop the eval runs: send the conversation and the server's tools
// to the model, run every tool call it makes against the real server, send the
// results back, and stop when it answers. `createMessage` is injected so tests
// can stand in for the model.

const ZERO_USAGE = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

const textOf = (content) => content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
const thinkingOf = (content) => content.filter((b) => b.type === "thinking").map((b) => b.thinking).filter(Boolean).join("\n");

/**
 * Returns what the grader and the report need:
 * { calls, final_text, last_user, transcript, model, usage, stop_reason, refused, steps }.
 * `calls[i].step` is the index of the model response the call came in, so two
 * calls with the same step were made in parallel.
 */
export async function runConversation({ createMessage, server, system, messages, model, maxSteps = 6, maxTokens = 16000, effort }) {
  const convo = messages.map((m) => ({ role: m.role, content: m.content }));
  const transcript = [{ role: "system", content: system }, ...messages.map((m) => ({ role: m.role, content: m.content }))];
  const calls = [];
  const usage = { ...ZERO_USAGE };
  let finalText = "";
  let stopReason = null;
  let served = null;
  let steps = 0;

  while (steps < maxSteps) {
    const res = await createMessage({
      model,
      max_tokens: maxTokens,
      system,
      tools: server.tools,
      messages: convo,
      ...(effort ? { output_config: { effort } } : {})
    });
    const step = steps++;
    served = res.model ?? served;
    stopReason = res.stop_reason;
    for (const key of Object.keys(ZERO_USAGE)) usage[key] += res.usage?.[key] ?? 0;

    const content = res.content ?? [];
    const text = textOf(content);
    const thinking = thinkingOf(content);
    const turn = (role, extra) => ({ role, ...extra, ...(thinking ? { thinking } : {}) });

    // A server-side pause: hand the turn back unchanged and let it continue.
    if (stopReason === "pause_turn") {
      convo.push({ role: "assistant", content });
      continue;
    }

    const uses = content.filter((b) => b.type === "tool_use");
    // A refusal or a clipped response is never acted on: a tool call cut off at
    // max_tokens has half its arguments.
    if (!uses.length || stopReason === "refusal" || stopReason === "max_tokens") {
      finalText = text;
      if (text) transcript.push(turn("assistant", { content: text }));
      break;
    }

    // Thinking blocks go back exactly as they came.
    convo.push({ role: "assistant", content });
    if (text) transcript.push({ role: "assistant", content: text });

    const results = [];
    const resultTurns = [];
    for (const use of uses) {
      const out = await server.callTool(use.name, use.input);
      calls.push({ name: use.name, input: use.input, step, result: out.text, is_error: out.is_error });
      transcript.push(turn("tool_call", { name: use.name, content: JSON.stringify(use.input ?? {}, null, 2) }));
      resultTurns.push({ role: "tool_result", name: use.name, content: out.text });
      results.push({ type: "tool_result", tool_use_id: use.id, content: out.text, ...(out.is_error ? { is_error: true } : {}) });
    }
    transcript.push(...resultTurns);
    // Every result of a parallel batch goes back in one user message.
    convo.push({ role: "user", content: results });
    if (steps >= maxSteps) stopReason = "max_steps";
  }

  return {
    calls,
    final_text: finalText,
    last_user: [...messages].reverse().find((m) => m.role === "user")?.content ?? "",
    transcript,
    model: served,
    usage,
    stop_reason: stopReason,
    refused: stopReason === "refusal",
    steps
  };
}

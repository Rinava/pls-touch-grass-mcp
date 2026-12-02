// A small MCP client over stdio: start a server, list its tools, call them, and
// keep the process open across calls so one conversation sees one server.

import { spawn } from "node:child_process";
import { once } from "node:events";

const REQUEST_TIMEOUT_MS = 20_000;

export async function connect(command, args, { env, cwd } = {}) {
  const child = spawn(command, args, { env, cwd, stdio: ["pipe", "pipe", "pipe"] });
  const pending = new Map();
  let nextId = 1;
  let buffer = "";
  let stderr = "";
  let gone = null;

  const fail = (why) => {
    gone ??= why;
    for (const waiter of pending.values()) waiter.reject(new Error(why));
    pending.clear();
  };
  child.on("error", (e) => fail(`MCP server did not start: ${e.message}`));
  child.on("exit", (code) => fail(`MCP server exited with code ${code}${stderr.trim() ? `: ${stderr.trim()}` : ""}`));
  child.stderr.on("data", (d) => (stderr = (stderr + d).slice(-2000)));
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    let newline;
    while ((newline = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);
      if (!line.trim()) continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }
      const waiter = pending.get(message.id);
      if (!waiter) continue;
      pending.delete(message.id);
      waiter.resolve(message);
    }
  });

  const send = (message) => child.stdin.write(JSON.stringify(message) + "\n");

  function request(method, params) {
    if (gone) return Promise.reject(new Error(gone));
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`${method} got no answer in ${REQUEST_TIMEOUT_MS} ms`));
      }, REQUEST_TIMEOUT_MS);
      const settle = (fn) => (value) => {
        clearTimeout(timer);
        fn(value);
      };
      pending.set(id, { resolve: settle(resolve), reject: settle(reject) });
      send({ jsonrpc: "2.0", id, method, params });
    });
  }

  async function close() {
    if (child.exitCode !== null) return;
    child.stdin.end();
    const killer = setTimeout(() => child.kill("SIGKILL"), 2000);
    await once(child, "exit").catch(() => {});
    clearTimeout(killer);
  }

  try {
    const init = await request("initialize", {
      protocolVersion: "2026-07-28",
      capabilities: {},
      clientInfo: { name: "pls-touch-grass-evals", version: "0" }
    });
    if (init.error) throw new Error(`initialize failed: ${init.error.message}`);
    send({ jsonrpc: "2.0", method: "notifications/initialized" });
    const listed = await request("tools/list", {});
    if (listed.error) throw new Error(`tools/list failed: ${listed.error.message}`);

    return {
      serverInfo: init.result.serverInfo,
      instructions: init.result.instructions ?? null,
      tools: listed.result.tools,
      /** A tool that errors, or that the server does not have, comes back as { is_error: true }. */
      async callTool(name, input) {
        const res = await request("tools/call", { name, arguments: input ?? {} });
        if (res.error) return { text: res.error.message, is_error: true };
        const text = (res.result.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
        return { text, is_error: res.result.isError === true };
      },
      close
    };
  } catch (e) {
    await close();
    throw e;
  }
}

/** MCP tool definitions as the Messages API takes them. */
export function toAnthropicTools(tools) {
  return tools.map((tool) => {
    const { $schema, ...schema } = tool.inputSchema ?? {};
    return {
      name: tool.name,
      description: tool.description ?? "",
      input_schema: { ...schema, type: "object" }
    };
  });
}

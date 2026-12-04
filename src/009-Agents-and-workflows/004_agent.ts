// Agent: Claude is given a GOAL and TOOLS and decides its own path. The loop ends when Claude stops
// calling tools or a step budget runs out. Contrast with the workflows, where WE fix the path.
//
// Design points from NOTES.md:
//  - Read tools (list_files, read_file), a write tool (write_file) and an execution-free sandbox.
//  - Environment inspection: the system prompt tells the agent to look before it acts.
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Tool } from "@anthropic-ai/sdk/resources/messages";
import { addMessage, chatMessage, textOf, type Messages } from "../shared/index.js";
import { runTools, type ToolRunner } from "../004-Tool-use-with-Claude/tools.js";

const sandbox = join(dirname(fileURLToPath(import.meta.url)), "sandbox");
mkdirSync(sandbox, { recursive: true });
if (!existsSync(join(sandbox, "notes.txt"))) {
  writeFileSync(join(sandbox, "notes.txt"), "todo: buy milk\ntodo: call the dentist\ndone: file taxes\n");
}

const safe = (p: string) => {
  const abs = resolve(sandbox, p);
  if (abs !== sandbox && !abs.startsWith(sandbox + sep)) throw new Error("Path escapes the sandbox");
  return abs;
};

const tools: Tool[] = [
  {
    name: "list_files",
    description: "List the files in the working directory (read tool). Use this first to inspect the environment.",
    input_schema: { type: "object", properties: {}, required: [] },
  },
  {
    name: "read_file",
    description: "Read a text file from the working directory (read tool).",
    input_schema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] },
  },
  {
    name: "write_file",
    description: "Create or overwrite a text file in the working directory (write tool).",
    input_schema: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] },
  },
];

const run: ToolRunner = (name, input) => {
  switch (name) {
    case "list_files": return readdirSync(sandbox);
    case "read_file": return readFileSync(safe(input.path), "utf8");
    case "write_file": writeFileSync(safe(input.path), input.content); return `Wrote ${input.path}`;
    default: throw new Error(`Unknown tool: ${name}`);
  }
};

export async function runAgent(goal: string, maxSteps = 10): Promise<string> {
  const messages: Messages = [];
  addMessage(messages, goal, "user");

  for (let step = 1; step <= maxSteps; step++) {
    const response = await chatMessage(messages, {
      tools,
      maxTokens: 2000,
      system: "You are an autonomous file-management agent. Inspect the environment before acting, work step by step, and finish with a short summary of what you did.",
    });
    addMessage(messages, response.content, "assistant");

    if (response.stop_reason !== "tool_use") return textOf(response);

    for (const b of response.content) if (b.type === "tool_use") console.log(`step ${step}: ${b.name}(${JSON.stringify(b.input)})`);
    addMessage(messages, await runTools(response, run), "user");
  }
  return `Stopped: step budget of ${maxSteps} exhausted.`;
}

if (process.argv[1]?.endsWith("004_agent.ts")) {
  console.log(await runAgent("Read notes.txt and write a new file todo_only.txt containing just the open todo items."));
}

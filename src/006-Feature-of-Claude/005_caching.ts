// Prompt caching: mark stable prefixes (tools, system prompt) with cache_control and later requests
// reuse the processed prefix — cheaper and faster. Min cacheable prefix is ~1024 tokens.
// Cache order is tools -> system -> messages; a breakpoint caches everything up to it.
import type { Tool } from "@anthropic-ai/sdk/resources/messages";
import { addMessage } from "../shared/index.js";
import {
  addDurationToDatetimeSchema,
  getCurrentDatetimeSchema,
  setReminderSchema,
} from "../004-Tool-use-with-Claude/tools.js";
import { chat, readData } from "./lib.js";

const codePrompt = readData("code_prompt.txt"); // ~6k tokens

const dbQuerySchema: Tool = {
  name: "db_query",
  description:
    "Executes SQL queries against a SQLite database and returns the results. Supports SELECT, INSERT, UPDATE, DELETE and other statements. For SELECT queries it returns structured rows; for other statements it returns metadata such as the number of rows affected.",
  input_schema: {
    type: "object",
    properties: {
      query: { type: "string", description: "The SQL query to execute against the database." },
      database_path: { type: "string", description: "Path to the SQLite database file. Defaults to the configured database." },
      params: { type: "object", description: "Named parameters to bind to the query, e.g. {'user_id': 123} for ':user_id'." },
      result_format: { type: "string", enum: ["dict", "list", "table"], default: "dict", description: "How to format SELECT results." },
      max_rows: { type: "integer", default: 1000, description: "Maximum rows to return for SELECT queries (0 = no limit)." },
      transaction: { type: "boolean", default: false, description: "Whether to wrap the query in a transaction." },
    },
    required: ["query"],
  },
};

const tools: Tool[] = [dbQuerySchema, addDurationToDatetimeSchema, setReminderSchema, getCurrentDatetimeSchema];

// cache_control on the LAST tool caches the whole tools array; on the system block caches tools+system.
const cachedTools = tools.map((t, i) => (i === tools.length - 1 ? { ...t, cache_control: { type: "ephemeral" as const } } : t));
const system = [{ type: "text" as const, text: codePrompt, cache_control: { type: "ephemeral" as const } }];

for (const attempt of [1, 2]) {
  const messages: Parameters<typeof chat>[0] = [];
  addMessage(messages, "what's 1+1?", "user");
  const response = await chat(messages, { tools: cachedTools, system });
  const u = response.usage;
  console.log(
    `request ${attempt}: cache_creation=${u.cache_creation_input_tokens} cache_read=${u.cache_read_input_tokens} input=${u.input_tokens}`,
  );
}

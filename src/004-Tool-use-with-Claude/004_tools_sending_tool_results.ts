// Execute the requested tool and send a tool_result back in a user message.
import { client, SONNET, type Messages } from "../shared/index.js";
import { getCurrentDatetime, getCurrentDatetimeSchema } from "./tools.js";

const messages: Messages = [{ role: "user", content: "What is the exact time, formatted as HH:MM:SS?" }];
const tools = [getCurrentDatetimeSchema];

const response = await client.messages.create({ model: SONNET, max_tokens: 1000, messages, tools });
messages.push({ role: "assistant", content: response.content });

const toolUse = response.content.find((b) => b.type === "tool_use");
if (!toolUse || toolUse.type !== "tool_use") throw new Error("Claude did not call the tool");

const result = getCurrentDatetime((toolUse.input as { date_format?: string }).date_format);

messages.push({
  role: "user",
  content: [{ type: "tool_result", tool_use_id: toolUse.id, content: result, is_error: false }],
});

const final = await client.messages.create({ model: SONNET, max_tokens: 1000, messages, tools });
console.log(JSON.stringify(final.content, null, 2));

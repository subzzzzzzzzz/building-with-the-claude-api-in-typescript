// With tools, responses are multi-block messages (text + tool_use). Append the *whole* content back.
import { client, SONNET, type Messages } from "../shared/index.js";
import { getCurrentDatetimeSchema } from "./tools.js";

const messages: Messages = [{ role: "user", content: "What is the exact time, formatted as HH:MM:SS?" }];

const response = await client.messages.create({
  model: SONNET,
  max_tokens: 1000,
  messages,
  tools: [getCurrentDatetimeSchema],
});

messages.push({ role: "assistant", content: response.content });
console.log(JSON.stringify(messages, null, 2));

// Some questions need several tool calls in sequence ("What day is 103 days from today?").
// First turn only: show that Claude asks for the first tool and we append its message.
import { addMessage, chatMessage, type Messages } from "../shared/index.js";
import { getCurrentDatetimeSchema } from "./tools.js";

const messages: Messages = [];
addMessage(messages, "Whats the current time in HH:MM:SS format?", "user");

const response = await chatMessage(messages, { tools: [getCurrentDatetimeSchema] });
addMessage(messages, response.content, "assistant");

console.log(JSON.stringify(messages, null, 2));

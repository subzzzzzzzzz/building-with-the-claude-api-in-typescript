// Basic API requests and multi-turn conversations: Claude is stateless, so we resend the history.
import { addUserMessage, addAssistantMessage, chat, type Messages } from "../shared/index.js";

const messages: Messages = [];

addUserMessage(messages, "Define quantum computing in one sentence.");
let answer = await chat(messages);
addAssistantMessage(messages, answer);
console.log(answer);

addUserMessage(messages, "Write another sentence");
answer = await chat(messages);
console.log(answer);

// Multi-turn conversation. The API is stateless, so we resend the full history each call.
import { addAssistantMessage, addUserMessage, chatSonnet as chat, type Message } from "../lib/chat.js";

const messages: Message[] = [];

addUserMessage(messages, "Define quantum computing in one sentence");
const answer = await chat(messages);
addAssistantMessage(messages, answer);

addUserMessage(messages, "Write another sentence");
const finalAnswer = await chat(messages); // sees the whole conversation
addAssistantMessage(messages, finalAnswer);

console.dir(messages, { depth: null });

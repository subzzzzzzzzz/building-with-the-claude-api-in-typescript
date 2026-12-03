// Exercise: a system prompt that makes Claude return code only.
import { addAssistantMessage, addUserMessage, chatSonnet as chat, type Message } from "../lib/chat.js";

const systemPrompt = `
 You are a code assistant. Return the code content only. Don't include any other text.
`;

const messages: Message[] = [];
addUserMessage(messages, "Write a Python function that checks a string for duplicate characters.");

const response = await chat(messages, { system: systemPrompt });
addAssistantMessage(messages, response);

console.log(response);

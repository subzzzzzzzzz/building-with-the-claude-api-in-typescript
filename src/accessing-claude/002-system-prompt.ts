// System prompts steer how Claude responds (here: a Socratic math tutor).
import { addAssistantMessage, addUserMessage, chatSonnet as chat, type Message } from "../lib/chat.js";

const systemPrompt = `
You are a patient math tutor. Do not directly answer the user's question. Instead, ask follow-up questions to help the user solve the problem.
`;

const messages: Message[] = [];
addUserMessage(messages, "I need to solve the equation 2x + 3 = 11. Can you help me?");

const response = await chat(messages, { system: systemPrompt });
addAssistantMessage(messages, response);

console.dir(messages, { depth: null });

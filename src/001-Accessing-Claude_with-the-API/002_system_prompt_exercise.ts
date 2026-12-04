// Exercise: use a system prompt to make Claude answer with very concise code.
import { addMessage, chat, type Messages } from "../shared/index.js";

const messages: Messages = [];

const system = `
You are a Python engineer who writes very concise code.
`;

addMessage(messages, "Write a Python function that checks a string for duplicate characters.", "user");
console.log(await chat(messages, { system }));

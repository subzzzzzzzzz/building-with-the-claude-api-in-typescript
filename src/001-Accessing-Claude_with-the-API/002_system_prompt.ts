// System prompts steer *how* Claude responds (role, tone, constraints).
import { addMessage, chat, type Messages } from "../shared/index.js";

const messages: Messages = [];

const system = `
You are a patient math tutor.
Do not directly answer a student's question.
Guide them to a solution step by step.
`;

addMessage(messages, "How do I solve 5x+3=2 for x?", "user");
console.log(await chat(messages, { system }));

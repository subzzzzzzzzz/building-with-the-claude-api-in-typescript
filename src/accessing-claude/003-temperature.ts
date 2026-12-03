// Temperature: 0.0 is near-deterministic, 1.0 is the most varied.
import { addUserMessage, chatSonnet as chat, type Message } from "../lib/chat.js";

const messages: Message[] = [];
addUserMessage(messages, "Generate a one sentence story about a cat.");

const response1 = await chat(messages, { temperature: 0.0 });
const response2 = await chat(messages, { temperature: 0.5 });
const response3 = await chat(messages, { temperature: 1.0 });

console.log("temperature=0.0:", response1);
console.log("temperature=0.5:", response2);
console.log("temperature=1.0:", response3);

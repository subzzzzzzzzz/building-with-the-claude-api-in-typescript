// Controlling output: message prefilling + stop sequences.
//   - prefill: end the messages array with an assistant turn and Claude continues from it
//   - stop sequences: Claude stops as soon as it would emit one of these strings
import { addMessage, chat, type Messages } from "../shared/index.js";

// Prefilling
let messages: Messages = [];
addMessage(messages, "Is tea or coffee better at breakfast?", "user");
addMessage(messages, "Coffee is better because", "assistant");
console.log("Prefill:", await chat(messages));

// Stop sequences
messages = [];
addMessage(messages, "Count from 1 to 10", "user");
console.log("Stop sequence:", await chat(messages, { stopSequences: [", 5"] }));

// Structured data: prefill ```json and stop at the closing fence
messages = [];
addMessage(messages, "List 5 popular programming languages and their main use cases in JSON format.", "user");
addMessage(messages, "```json", "assistant");
const answer = await chat(messages, { stopSequences: ["```"] });
console.log("Structured:", JSON.parse(answer.trim()));

// Exercise: three AWS CLI commands, no commentary
messages = [];
addMessage(messages, "Generate three different sample AWS CLI commands. Each should be very short.", "user");
addMessage(messages, "Here are three short AWS CLI commands:```bash", "assistant");
console.log("Exercise:", (await chat(messages, { stopSequences: ["```"] })).trim());

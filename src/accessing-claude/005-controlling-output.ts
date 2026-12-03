// Controlling output with assistant prefill + stop sequences.
import { addAssistantMessage, addUserMessage, chatSonnet as chat, type Message } from "../lib/chat.js";
import { parseJson } from "../lib/text.js";

const messages: Message[] = [];
addUserMessage(messages, "Generate a very short event bridge rule as json");
addAssistantMessage(messages, "```json"); // prefill: Claude continues inside the fence

const text = await chat(messages, { stopSequences: ["```"] }); // stop at the closing fence

console.dir(parseJson(text), { depth: null });

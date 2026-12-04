// Streaming: receive the response in chunks as it is generated.
//
// Raw events: message_start, content_block_start, content_block_delta,
// content_block_stop, message_delta, message_stop.
import { addMessage, client, SONNET, type Messages } from "../shared/index.js";

const messages: Messages = [];
addMessage(messages, "Write a 1 sentence description of a fake database", "user");

// 1) Raw event stream
console.log("--- raw events ---");
const raw = await client.messages.create({ model: SONNET, max_tokens: 1000, messages, stream: true });
for await (const event of raw) console.log(event);

// 2) High-level helper: text chunks + final assembled message
console.log("--- text stream ---");
const stream = client.messages.stream({ model: SONNET, max_tokens: 1000, messages });
stream.on("text", (text) => process.stdout.write(text));
const final = await stream.finalMessage();
console.log("\n", final.usage);

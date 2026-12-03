// Streaming: (a) raw events, (b) the high-level helper.
import { addUserMessage, getClient, SONNET, type Message } from "../lib/chat.js";

const client = getClient();

// (a) Raw server-sent events
{
  const messages: Message[] = [];
  addUserMessage(messages, "Write 1 short story about a dog chasing a cat.");

  const stream = await client.messages.create({
    model: SONNET,
    max_tokens: 1000,
    messages,
    stream: true,
  });

  for await (const event of stream) {
    console.log(event);
  }
}

// (b) High-level helper: text deltas + the assembled final message
{
  const messages: Message[] = [];
  addUserMessage(messages, "Write 1 short story about a dog chasing a cat.");

  const stream = client.messages
    .stream({ model: SONNET, max_tokens: 1000, messages })
    .on("text", (text) => process.stdout.write(text));

  const finalMessage = await stream.finalMessage();
  console.log("\n");
  console.dir(finalMessage, { depth: null });
}

// Fine-grained tool calling: stream tool arguments as Claude generates them.
// Without the beta flag the API buffers a complete, validated JSON object before streaming it;
// with it, you get partial JSON immediately (which may be invalid/incomplete).
import type { BetaMessageParam, BetaToolUnion } from "@anthropic-ai/sdk/resources/beta/messages";
import { client, SONNET } from "../shared/index.js";

const saveArticleSchema: BetaToolUnion = {
  name: "save_article",
  description: "Saves a scholarly journal article",
  input_schema: {
    type: "object",
    properties: {
      abstract: { type: "string", description: "Abstract of the article. One short sentence max" },
      meta: {
        type: "object",
        properties: {
          word_count: { type: "integer", description: "Word count" },
          review: { type: "string", description: "Eight sentence review of the paper" },
        },
        required: ["word_count", "review"],
      },
    },
    required: ["abstract", "meta"],
  },
};

async function runConversation(messages: BetaMessageParam[], tools: BetaToolUnion[], fineGrained = false) {
  while (true) {
    const stream = client.beta.messages.stream({
      model: SONNET,
      max_tokens: 1000,
      messages,
      tools,
      ...(fineGrained ? { betas: ["fine-grained-tool-streaming-2025-05-14"] } : {}),
    });

    for await (const event of stream) {
      if (event.type === "content_block_start" && event.content_block.type === "tool_use") {
        console.log(`\n>>> Tool Call: "${event.content_block.name}"`);
      } else if (event.type === "content_block_delta") {
        if (event.delta.type === "text_delta") process.stdout.write(event.delta.text);
        if (event.delta.type === "input_json_delta" && event.delta.partial_json) process.stdout.write(event.delta.partial_json);
      } else if (event.type === "content_block_stop") {
        console.log("\n");
      }
    }

    const response = await stream.finalMessage();
    messages.push({ role: "assistant", content: response.content });
    if (response.stop_reason !== "tool_use") break;

    messages.push({
      role: "user",
      content: response.content
        .filter((b) => b.type === "tool_use")
        .map((b) => ({ type: "tool_result" as const, tool_use_id: b.id, content: JSON.stringify("Article saved!") })),
    });
  }
}

await runConversation(
  [{ role: "user", content: "Create and save a fake computer science article" }],
  [saveArticleSchema],
  true,
);

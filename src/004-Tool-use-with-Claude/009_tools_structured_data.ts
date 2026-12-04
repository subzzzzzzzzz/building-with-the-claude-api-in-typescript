// Structured data via tools: force a tool call with tool_choice and read `input` as your JSON.
// More reliable than prefill + stop sequences, at the cost of a bit more setup.
import { addMessage, chatMessage, textOf, type Messages } from "../shared/index.js";
import { articleSummarySchema } from "./tools.js";

let messages: Messages = [];
addMessage(
  messages,
  `
    Write a one-paragraph schorarly article about computer science.
    Include a title and author name.
    `,
  "user",
);
const article = textOf(await chatMessage(messages));
console.log(article);

messages = [];
addMessage(messages, article, "user");
const response = await chatMessage(messages, {
  tools: [articleSummarySchema],
  toolChoice: { type: "tool", name: "article_summary" },
});

const block = response.content[0];
if (block?.type === "tool_use") console.log(block.input);

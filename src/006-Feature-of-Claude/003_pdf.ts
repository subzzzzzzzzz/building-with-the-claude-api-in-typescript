// PDF support: same shape as images but with a `document` block and media_type application/pdf.
import { readFileSync } from "node:fs";
import { addMessage, textOf } from "../shared/index.js";
import { chat, dataPath } from "./lib.js";

const fileBytes = readFileSync(dataPath("earth.pdf")).toString("base64");

const messages: Parameters<typeof chat>[0] = [];
addMessage(
  messages,
  [
    { type: "document", source: { type: "base64", media_type: "application/pdf", data: fileBytes } },
    { type: "text", text: "Summarize the document in one sentence" },
  ],
  "user",
);

console.log(textOf(await chat(messages)));

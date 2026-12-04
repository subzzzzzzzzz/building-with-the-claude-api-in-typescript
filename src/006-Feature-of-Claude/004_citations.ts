// Citations: enable them on a document block and Claude's text blocks come back with
// `citations` pointing at the exact passages (char ranges for text, page ranges for PDFs).
import { readFileSync } from "node:fs";
import { addMessage } from "../shared/index.js";
import { chat, dataPath, readData } from "./lib.js";

const articleText = readData("earth_article.txt");
const usePdf = process.argv.includes("--pdf");

const documentBlock = usePdf
  ? {
      type: "document" as const,
      source: { type: "base64" as const, media_type: "application/pdf" as const, data: readFileSync(dataPath("earth.pdf")).toString("base64") },
      title: "earth.pdf",
      citations: { enabled: true },
    }
  : {
      type: "document" as const,
      source: { type: "text" as const, media_type: "text/plain" as const, data: articleText },
      title: "Earth Article",
      citations: { enabled: true },
    };

const messages: Parameters<typeof chat>[0] = [];
addMessage(
  messages,
  [documentBlock, { type: "text", text: "How were Earth's atmosphere and oceans were formed?" }],
  "user",
);

const response = await chat(messages);
for (const block of response.content) {
  if (block.type !== "text") continue;
  console.log(block.text);
  for (const c of block.citations ?? []) console.log("   cite:", JSON.stringify(c));
}

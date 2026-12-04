// Claude-powered retrieval helpers: reranking and contextual retrieval.
import { chat, HAIKU, type Messages } from "../shared/index.js";
import type { Doc } from "./indexes.js";

/** Ask Claude to pick and order the k most relevant documents; returns their ids. */
export async function rerankerFn(docs: Doc[], queryText: string, k: number): Promise<string[]> {
  const joinedDocs = docs
    .map(
      (doc) => `
        <document>
        <document_id>${doc.id}</document_id>
        <document_content>${doc.content}</document_content>
        </document>
        `,
    )
    .join("\n");

  const prompt = `
    You are about to be given a set of documents, along with an id of each.
    Your task is to select and sort the ${k} most relevant documents to answer the user's question.

    Here is the user's question:
    <question>
    ${queryText}
    </question>

    Here are the documents to select from:
    <documents>
    ${joinedDocs}
    </documents>

    Respond in the following format:
    \`\`\`json
    {
        "document_ids": str[] # List document ids, ${k} elements long, sorted in order of decreasing relevance to the user's query. The most relevant documents should be listed first.
    }
    \`\`\`
    `;

  const messages: Messages = [
    { role: "user", content: prompt },
    { role: "assistant", content: "```json" },
  ];
  const text = await chat(messages, { model: HAIKU, stopSequences: ["```"] });
  return (JSON.parse(text) as { document_ids: string[] }).document_ids;
}

/** Contextual retrieval: prepend a Claude-written blurb situating the chunk within its source document. */
export async function addContext(textChunk: string, sourceText: string): Promise<string> {
  const prompt = `
    Write a short and succinct snippet of text to situate this chunk within the
    overall source document for the purposes of improving search retrieval of the chunk.

    Here is the original source document:
    <document>
    ${sourceText}
    </document>

    Here is the chunk we want to situate within the whole document:
    <chunk>
    ${textChunk}
    </chunk>

    Answer only with the succinct context and nothing else.
    `;
  const context = await chat([{ role: "user", content: prompt }], { model: HAIKU });
  return `${context}\n${textChunk}`;
}

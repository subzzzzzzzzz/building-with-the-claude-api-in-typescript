// Contextual retrieval: before indexing, ask Claude to write a short blurb that situates each chunk
// within the whole document, and prepend it to the chunk.
import { chunkBySection } from "./chunking";
import { addContext, rerankerFn } from "./claude";
import { generateEmbedding } from "./embeddings";
import { BM25Index, VectorIndex } from "./indexes";
import { readReport } from "./paths";
import { Retriever } from "./retriever";
import { mapLimit } from "../shared/index";

const reportText = readReport();
const chunks = chunkBySection(reportText);

// Rather than sending the whole document for every chunk, send the first few chunks plus the
// ones immediately before the current chunk (keeps prompts small and cacheable).
const numStartChunks = 2;
const numPrevChunks = 2;

const contextualizedChunks = await mapLimit(chunks, 3, async (chunk, i) => {
  const parts = [
    ...chunks.slice(0, Math.min(numStartChunks, chunks.length)),
    ...chunks.slice(Math.max(0, i - numPrevChunks), i),
  ];
  return addContext(chunk, parts.join("\n"));
});

const retriever = new Retriever(
  [new BM25Index(), new VectorIndex("cosine", generateEmbedding)],
  rerankerFn,
);
await retriever.addDocuments(contextualizedChunks.map((content) => ({ content })));

for (const [doc, score] of await retriever.search("what did the eng team do with INC-2023-Q4-011?", 3)) {
  console.log(score, "\n", doc.content.slice(0, 200), "\n---\n");
}

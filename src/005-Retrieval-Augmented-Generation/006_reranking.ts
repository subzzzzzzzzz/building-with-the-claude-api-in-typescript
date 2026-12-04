// Reranking: after hybrid retrieval, let Claude re-order the candidates.
import { chunkBySection } from "./chunking.js";
import { rerankerFn } from "./claude.js";
import { generateEmbedding } from "./embeddings.js";
import { BM25Index, VectorIndex } from "./indexes.js";
import { readReport } from "./paths.js";
import { Retriever } from "./retriever.js";

const chunks = chunkBySection(readReport());

const retriever = new Retriever(
  [new BM25Index(), new VectorIndex("cosine", generateEmbedding)],
  rerankerFn,
);
await retriever.addDocuments(chunks.map((content) => ({ content })));

for (const [doc, score] of await retriever.search("what did the eng team do with INC-2023-Q4-011?", 2)) {
  console.log(score, "\n", doc.content.slice(0, 200), "\n---\n");
}

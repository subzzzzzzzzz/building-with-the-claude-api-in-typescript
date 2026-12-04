// Reranking: after hybrid retrieval, let Claude re-order the candidates.
import { chunkBySection } from "./chunking";
import { rerankerFn } from "./claude";
import { generateEmbedding } from "./embeddings";
import { BM25Index, VectorIndex } from "./indexes";
import { readReport } from "./paths";
import { Retriever } from "./retriever";

const chunks = chunkBySection(readReport());

const retriever = new Retriever(
  [new BM25Index(), new VectorIndex("cosine", generateEmbedding)],
  rerankerFn,
);
await retriever.addDocuments(chunks.map((content) => ({ content })));

for (const [doc, score] of await retriever.search("what did the eng team do with INC-2023-Q4-011?", 2)) {
  console.log(score, "\n", doc.content.slice(0, 200), "\n---\n");
}

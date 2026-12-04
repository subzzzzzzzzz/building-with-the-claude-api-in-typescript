// Hybrid search: BM25 + vector indexes merged with Reciprocal Rank Fusion.
import { chunkBySection } from "./chunking.js";
import { generateEmbedding } from "./embeddings.js";
import { BM25Index, VectorIndex } from "./indexes.js";
import { readReport } from "./paths.js";
import { Retriever } from "./retriever.js";

const chunks = chunkBySection(readReport());

const vectorIndex = new VectorIndex("cosine", generateEmbedding);
const bm25Index = new BM25Index();
const retriever = new Retriever([bm25Index, vectorIndex]);

await retriever.addDocuments(chunks.map((content) => ({ content })));

for (const [doc, score] of await retriever.search("What happened with INC-2023-Q4-011?", 3)) {
  console.log(`Score: ${score.toFixed(4)}`);
  console.log(`Content: ${doc.content.slice(0, 200)}...`);
  console.log("-".repeat(50));
}

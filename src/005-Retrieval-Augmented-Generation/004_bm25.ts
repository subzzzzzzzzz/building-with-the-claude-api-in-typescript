// BM25 lexical search: great for exact tokens (IDs, error codes) that embeddings blur.
import { chunkBySection } from "./chunking.js";
import { BM25Index } from "./indexes.js";
import { readReport } from "./paths.js";

const store = new BM25Index();
for (const chunk of chunkBySection(readReport())) store.addDocument({ content: chunk });

for (const [doc, score] of store.search("What happened with INC-2023-Q4-011?", 3)) {
  console.log(score, "\n", doc.content.slice(0, 200), "\n---\n");
}

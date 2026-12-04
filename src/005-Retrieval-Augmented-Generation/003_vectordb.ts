// The 5-step RAG flow: chunk -> embed -> store -> embed the question -> similarity search.
import { chunkBySection } from "./chunking.js";
import { generateEmbedding } from "./embeddings.js";
import { VectorIndex } from "./indexes.js";
import { readReport } from "./paths.js";

// 1. Chunk the text by section
const chunks = chunkBySection(readReport());

// 2. Generate embeddings for each chunk (one bulk request)
const embeddings = await generateEmbedding(chunks);

// 3. Create a vector store and add each embedding to it
const store = new VectorIndex();
chunks.forEach((chunk, i) => store.addVector(embeddings[i]!, { content: chunk }));

// 4. Later, a user asks a question: embed it
const userEmbedding = await generateEmbedding("What did the software engineering dept do last year?");

// 5. Search the store: the 2 most relevant chunks
for (const [doc, distance] of await store.search(userEmbedding, 2)) {
  console.log(distance, "\n", doc.content.slice(0, 200), "\n");
}

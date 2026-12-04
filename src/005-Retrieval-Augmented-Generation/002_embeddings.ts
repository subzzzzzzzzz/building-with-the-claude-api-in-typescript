// Generate an embedding for a document chunk (needs VOYAGE_API_KEY).
import { chunkBySection } from "./chunking.js";
import { generateEmbedding } from "./embeddings.js";
import { readReport } from "./paths.js";

const chunks = chunkBySection(readReport());
const embedding = await generateEmbedding(chunks[0]!);
console.log(`dim=${embedding.length}`, embedding.slice(0, 8), "...");

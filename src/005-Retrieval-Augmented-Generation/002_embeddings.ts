// Generate an embedding for a document chunk (needs VOYAGE_API_KEY).
import { chunkBySection } from "./chunking";
import { generateEmbedding } from "./embeddings";
import { readReport } from "./paths";

const chunks = chunkBySection(readReport());
const embedding = await generateEmbedding(chunks[0]!);
console.log(`dim=${embedding.length}`, embedding.slice(0, 8), "...");

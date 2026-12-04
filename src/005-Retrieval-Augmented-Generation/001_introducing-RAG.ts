// Chunking strategies: size-based, structure-based (sentences), and section-based.
import { chunkByChar, chunkBySection, chunkBySentence } from "./chunking.js";
import { readReport } from "./paths.js";

const text = readReport();

const strategy = process.argv[2] ?? "sentence"; // char | sentence | section
const chunks =
  strategy === "char" ? chunkByChar(text) : strategy === "section" ? chunkBySection(text) : chunkBySentence(text, 5, 1);

for (const chunk of chunks) console.log(chunk + "\n----\n");

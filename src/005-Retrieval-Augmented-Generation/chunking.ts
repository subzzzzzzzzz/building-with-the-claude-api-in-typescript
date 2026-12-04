// Three chunking strategies: size-based, structure-based (sentences), semantic/section-based.

/** Fixed-size character windows with overlap. */
export function chunkByChar(text: string, chunkSize = 150, chunkOverlap = 20): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    chunks.push(text.slice(start, end));
    start = end < text.length ? end - chunkOverlap : text.length;
  }
  return chunks;
}

/** Groups of sentences, overlapping by `overlapSentences`. */
export function chunkBySentence(text: string, maxSentencesPerChunk = 5, overlapSentences = 1): string[] {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let start = 0;
  while (start < sentences.length) {
    const end = Math.min(start + maxSentencesPerChunk, sentences.length);
    chunks.push(sentences.slice(start, end).join(" "));
    start += Math.max(1, maxSentencesPerChunk - overlapSentences);
  }
  return chunks;
}

/** Split a markdown document on "## " headings. */
export function chunkBySection(documentText: string): string[] {
  return documentText.split("\n## ");
}

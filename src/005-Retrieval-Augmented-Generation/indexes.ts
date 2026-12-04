// In-memory search indexes: VectorIndex (semantic) and BM25Index (lexical).
export interface Doc {
  content: string;
  id?: string;
  [key: string]: unknown;
}
export type SearchResult = [doc: Doc, score: number];

export interface SearchIndex {
  addDocument(doc: Doc): Promise<void> | void;
  addDocuments(docs: Doc[]): Promise<void> | void;
  search(query: string, k?: number): Promise<SearchResult[]> | SearchResult[];
}

// ---------------------------------------------------------------------------------------------

type EmbedFn = {
  (text: string): Promise<number[]>;
  (texts: string[]): Promise<number[][]>;
};

export class VectorIndex implements SearchIndex {
  vectors: number[][] = [];
  documents: Doc[] = [];
  private dim: number | null = null;

  constructor(
    private distanceMetric: "cosine" | "euclidean" = "cosine",
    private embeddingFn?: EmbedFn,
  ) {}

  get length() {
    return this.vectors.length;
  }

  async addDocument(doc: Doc) {
    if (!this.embeddingFn) throw new Error("Embedding function not provided during initialization.");
    if (typeof doc.content !== "string") throw new TypeError("Document 'content' must be a string.");
    this.addVector(await this.embeddingFn(doc.content), doc);
  }

  /** Bulk add: one embedding request for all docs (avoids per-document rate limiting). */
  async addDocuments(docs: Doc[]) {
    if (!this.embeddingFn) throw new Error("Embedding function not provided during initialization.");
    const vectors = await this.embeddingFn(docs.map((d) => d.content));
    docs.forEach((doc, i) => this.addVector(vectors[i]!, doc));
  }

  addVector(vector: number[], doc: Doc) {
    if (typeof doc.content !== "string") throw new Error("Document must contain a 'content' string.");
    if (!this.vectors.length) this.dim = vector.length;
    else if (vector.length !== this.dim) throw new Error(`Inconsistent vector dimension. Expected ${this.dim}, got ${vector.length}`);
    this.vectors.push([...vector]);
    this.documents.push(doc);
  }

  /** Returns [doc, distance] sorted by ascending distance. */
  async search(query: string | number[], k = 1): Promise<SearchResult[]> {
    if (!this.vectors.length) return [];
    if (k <= 0) throw new Error("k must be a positive integer.");

    let q: number[];
    if (typeof query === "string") {
      if (!this.embeddingFn) throw new Error("Embedding function not provided for string query.");
      q = await this.embeddingFn(query);
    } else q = query;
    if (q.length !== this.dim) throw new Error(`Query vector dimension mismatch. Expected ${this.dim}, got ${q.length}`);

    const dist = this.distanceMetric === "cosine" ? cosineDistance : euclideanDistance;
    return this.vectors
      .map((v, i): SearchResult => [this.documents[i]!, dist(q, v)])
      .sort((a, b) => a[1] - b[1])
      .slice(0, k);
  }

  toString() {
    return `VectorIndex(count=${this.length}, dim=${this.dim}, metric='${this.distanceMetric}')`;
  }
}

export function euclideanDistance(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i]! - b[i]!) ** 2;
  return Math.sqrt(s);
}

export function cosineDistance(a: number[], b: number[]): number {
  let dot = 0, ma = 0, mb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    ma += a[i]! ** 2;
    mb += b[i]! ** 2;
  }
  ma = Math.sqrt(ma);
  mb = Math.sqrt(mb);
  if (ma === 0 && mb === 0) return 0;
  if (ma === 0 || mb === 0) return 1;
  return 1 - Math.max(-1, Math.min(1, dot / (ma * mb)));
}

// ---------------------------------------------------------------------------------------------

export class BM25Index implements SearchIndex {
  documents: Doc[] = [];
  private corpusTokens: string[][] = [];
  private docLen: number[] = [];
  private docFreqs = new Map<string, number>();
  private avgDocLen = 0;
  private idf = new Map<string, number>();
  private built = false;

  constructor(
    private k1 = 1.5,
    private b = 0.75,
    private tokenizer: (text: string) => string[] = defaultTokenizer,
  ) {}

  get length() {
    return this.documents.length;
  }

  addDocument(doc: Doc) {
    if (typeof doc.content !== "string") throw new TypeError("Document 'content' must be a string.");
    const tokens = this.tokenizer(doc.content);
    this.documents.push(doc);
    this.corpusTokens.push(tokens);
    this.docLen.push(tokens.length);
    for (const t of new Set(tokens)) this.docFreqs.set(t, (this.docFreqs.get(t) ?? 0) + 1);
    this.built = false;
  }

  addDocuments(docs: Doc[]) {
    docs.forEach((d) => this.addDocument(d));
  }

  private build() {
    const N = this.documents.length;
    this.avgDocLen = N ? this.docLen.reduce((a, b) => a + b, 0) / N : 0;
    this.idf.clear();
    for (const [term, freq] of this.docFreqs) this.idf.set(term, Math.log((N - freq + 0.5) / (freq + 0.5) + 1));
    this.built = true;
  }

  private score(queryTokens: string[], i: number): number {
    const counts = new Map<string, number>();
    for (const t of this.corpusTokens[i]!) counts.set(t, (counts.get(t) ?? 0) + 1);
    const len = this.docLen[i]!;
    let score = 0;
    for (const t of queryTokens) {
      const idf = this.idf.get(t);
      if (idf === undefined) continue;
      const tf = counts.get(t) ?? 0;
      const num = idf * tf * (this.k1 + 1);
      const den = tf + this.k1 * (1 - this.b + this.b * (len / this.avgDocLen));
      score += num / (den + 1e-9);
    }
    return score;
  }

  /** Returns [doc, normalized score] where LOWER is better (exp(-factor*raw)), to match VectorIndex distances. */
  search(query: string, k = 1, scoreNormalizationFactor = 0.1): SearchResult[] {
    if (!this.documents.length) return [];
    if (k <= 0) throw new Error("k must be a positive integer.");
    if (!this.built) this.build();
    if (this.avgDocLen === 0) return [];

    const qt = this.tokenizer(query);
    if (!qt.length) return [];

    return this.documents
      .map((doc, i) => ({ doc, raw: this.score(qt, i) }))
      .filter((x) => x.raw > 1e-9)
      .sort((a, b) => b.raw - a.raw)
      .slice(0, k)
      .map((x): SearchResult => [x.doc, Math.exp(-scoreNormalizationFactor * x.raw)])
      .sort((a, b) => a[1] - b[1]);
  }
}

export function defaultTokenizer(text: string): string[] {
  return text.toLowerCase().split(/\W+/).filter(Boolean);
}

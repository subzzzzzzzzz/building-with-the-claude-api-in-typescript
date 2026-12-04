// Hybrid retriever: fan a query out to several indexes and merge with Reciprocal Rank Fusion (RRF),
// optionally followed by an LLM reranker.
import { randomBytes } from "node:crypto";
import type { Doc, SearchIndex, SearchResult } from "./indexes.js";

export type RerankerFn = (docs: Doc[], queryText: string, k: number) => Promise<string[]>;

const randomId = () => randomBytes(3).toString("base64url").slice(0, 4);

export class Retriever {
  private indexes: SearchIndex[];

  constructor(indexes: SearchIndex[], private rerankerFn?: RerankerFn) {
    if (!indexes.length) throw new Error("At least one index must be provided");
    this.indexes = indexes;
  }

  async addDocument(doc: Doc) {
    doc.id ??= randomId();
    for (const index of this.indexes) await index.addDocument(doc);
  }

  /** Bulk add so embedding providers get one request instead of N. */
  async addDocuments(docs: Doc[]) {
    for (const d of docs) d.id ??= randomId();
    for (const index of this.indexes) await index.addDocuments(docs);
  }

  async search(queryText: string, k = 1, kRrf = 60): Promise<SearchResult[]> {
    if (k <= 0) throw new Error("k must be a positive integer.");
    if (kRrf < 0) throw new Error("k_rrf must be non-negative.");

    const allResults = await Promise.all(this.indexes.map((index) => index.search(queryText, k * 5)));

    // Doc identity = object identity (the same Doc object is stored in every index).
    const ranks = new Map<Doc, number[]>();
    allResults.forEach((results, idx) => {
      results.forEach(([doc], rank) => {
        if (!ranks.has(doc)) ranks.set(doc, new Array(this.indexes.length).fill(Infinity));
        ranks.get(doc)![idx] = rank + 1;
      });
    });

    const rrf = (rs: number[]) => rs.filter(Number.isFinite).reduce((s, r) => s + 1 / (kRrf + r), 0);
    let result: SearchResult[] = [...ranks.entries()]
      .map(([doc, rs]): SearchResult => [doc, rrf(rs)])
      .filter(([, score]) => score > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, k);

    if (this.rerankerFn) {
      const docs = result.map(([d]) => d);
      docs.forEach((d) => (d.id ??= randomId()));
      const lookup = new Map(docs.map((d) => [d.id!, d]));
      const scores = new Map(result.map(([d, s]) => [d, s]));
      const rerankedIds = await this.rerankerFn(docs, queryText, k);
      result = rerankedIds.filter((id) => lookup.has(id)).map((id): SearchResult => [lookup.get(id)!, scores.get(lookup.get(id)!) ?? 0]);
    }
    return result;
  }
}

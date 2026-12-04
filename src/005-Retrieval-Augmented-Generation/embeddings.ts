// Voyage AI embeddings via the REST API (Anthropic doesn't offer embeddings; it recommends Voyage).
import "../shared/client.js"; // loads .env

const BATCH = 128; // Voyage max inputs per request

async function embedBatch(input: string[], model: string, inputType: "query" | "document"): Promise<number[][]> {
  const key = process.env.VOYAGE_API_KEY;
  if (!key) throw new Error("VOYAGE_API_KEY is not set");
  const res = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ input, model, input_type: inputType }),
  });
  if (!res.ok) throw new Error(`Voyage API ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
  return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

export function generateEmbedding(text: string, model?: string, inputType?: "query" | "document"): Promise<number[]>;
export function generateEmbedding(texts: string[], model?: string, inputType?: "query" | "document"): Promise<number[][]>;
export async function generateEmbedding(
  chunks: string | string[],
  model = "voyage-3-large",
  inputType: "query" | "document" = "query",
): Promise<number[] | number[][]> {
  const list = Array.isArray(chunks) ? chunks : [chunks];
  const out: number[][] = [];
  for (let i = 0; i < list.length; i += BATCH) out.push(...(await embedBatch(list.slice(i, i + BATCH), model, inputType)));
  return Array.isArray(chunks) ? out : out[0]!;
}

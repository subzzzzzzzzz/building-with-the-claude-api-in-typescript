// NOTE: Module 009 has no code in the Python repo (notes only); these examples implement NOTES.md.
//
// Chaining workflow: a fixed sequence of Claude calls; each step's output feeds the next.
//   Input -> [Draft] -> [Review] -> [Polish] -> Output
import { chat, HAIKU } from "../shared/index.js";

const ask = (prompt: string, system?: string) =>
  chat([{ role: "user", content: prompt }], { model: HAIKU, maxTokens: 1500, ...(system ? { system } : {}) });

export async function writeProductBlurb(product: string): Promise<string> {
  const draft = await ask(`Write a first-draft product description (about 100 words) for: ${product}`);
  console.log("--- draft ---\n" + draft);

  const critique = await ask(
    `Review this product description. List the 3 most important problems (clarity, tone, claims we can't support):\n\n<draft>\n${draft}\n</draft>`,
  );
  console.log("--- critique ---\n" + critique);

  const final = await ask(
    `Rewrite the draft to fix every problem in the critique. Output only the final description.\n\n<draft>\n${draft}\n</draft>\n\n<critique>\n${critique}\n</critique>`,
  );
  return final;
}

if (process.argv[1]?.endsWith("001_chaining.ts")) {
  console.log("--- final ---\n" + (await writeProductBlurb("a reusable, vacuum-insulated water bottle")));
}

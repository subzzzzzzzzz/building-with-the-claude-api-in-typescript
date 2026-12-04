// Parallelization workflow. Two variants:
//   Sectioning: split a task into independent chunks, run them concurrently, then aggregate.
//   Voting:     run the SAME task several times and aggregate for confidence.
import { chat, chatJson, HAIKU, mapLimit } from "../shared/index.js";

const ask = (prompt: string) => chat([{ role: "user", content: prompt }], { model: HAIKU, maxTokens: 800 });

/** Sectioning: review code from independent angles in parallel, then merge. */
export async function parallelCodeReview(code: string): Promise<string> {
  const aspects = ["security vulnerabilities", "performance problems", "readability and naming"];

  const reviews = await Promise.all(
    aspects.map((aspect) =>
      ask(`Review this code ONLY for ${aspect}. Be concise (max 3 bullets).\n\n<code>\n${code}\n</code>`).then((text) => ({ aspect, text })),
    ),
  );

  const merged = reviews.map((r) => `## ${r.aspect}\n${r.text}`).join("\n\n");
  return ask(`Combine these independent reviews into one prioritised list of action items:\n\n${merged}`);
}

/** Voting: classify N times and take the majority (also report agreement as confidence). */
export async function voteOnSafety(content: string, votes = 5): Promise<{ verdict: "safe" | "unsafe"; confidence: number }> {
  const results = await mapLimit(Array.from({ length: votes }), votes, () =>
    chatJson<{ verdict: "safe" | "unsafe" }>(
      [
        {
          role: "user",
          content: `Is this user-generated content safe to publish on a children's site? Respond as JSON {"verdict": "safe" | "unsafe"}.\n\n<content>\n${content}\n</content>`,
        },
      ],
      { model: HAIKU, temperature: 1.0 },
    ),
  );
  const unsafe = results.filter((r) => r.verdict === "unsafe").length;
  const verdict = unsafe > votes / 2 ? "unsafe" : "safe";
  return { verdict, confidence: Math.max(unsafe, votes - unsafe) / votes };
}

if (process.argv[1]?.endsWith("003_parallelization.ts")) {
  const snippet = `app.get("/user", (req, res) => {
  const rows = db.query("SELECT * FROM users WHERE id = " + req.query.id);
  for (const r of rows) for (const s of rows) if (r.id == s.id) res.write(JSON.stringify(r));
  res.end();
});`;
  console.log(await parallelCodeReview(snippet));
  console.log(await voteOnSafety("Come to my party, we will have cake and games!"));
}

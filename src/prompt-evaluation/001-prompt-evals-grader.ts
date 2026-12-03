// Step 2: model-based grading only (score 1-10 from an LLM judge).
// Pass --generate to regenerate dataset.json.
import { main } from "./shared.js";

await main(
  { format: false, criteria: false },
  { modelGrader: true, useCriteria: false, syntaxGrader: false, constrainedPrompt: false },
);

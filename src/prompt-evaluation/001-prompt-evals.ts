// Step 1: eval skeleton. Generates a dataset, runs the prompt, grading is a TODO (score = 10).
// Pass --generate to regenerate dataset.json.
import { main } from "./shared.js";

await main(
  { format: false, criteria: false },
  { modelGrader: false, useCriteria: false, syntaxGrader: false, constrainedPrompt: false },
);

// Step 3: model grade + code-based syntax grade, averaged. Dataset items carry a `format`.
// Pass --generate to regenerate dataset.json.
import { main } from "./shared.js";

await main(
  { format: true, criteria: false },
  { modelGrader: true, useCriteria: false, syntaxGrader: true, constrainedPrompt: true },
);

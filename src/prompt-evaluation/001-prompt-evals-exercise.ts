// Full version: `format` + per-case `solution_criteria` fed to the grader, plus syntax grading.
// Pass --generate to regenerate dataset.json.
import { main } from "./shared.js";

await main(
  { format: true, criteria: true },
  { modelGrader: true, useCriteria: true, syntaxGrader: true, constrainedPrompt: true },
);

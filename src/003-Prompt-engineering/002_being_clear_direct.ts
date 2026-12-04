// Technique: be clear and direct. Lead with an action verb and state the task.
import { addMessage, chat, type Messages } from "../shared/index.js";
import { PromptEvaluator, type PromptInputs } from "./evaluator.js";
import { dataPath, outputPath, regen } from "./paths.js";

// Increase maxConcurrentTasks for more concurrency, but beware of rate limit errors!
const evaluator = new PromptEvaluator(1);

await evaluator.generateDataset({
  taskDescription: `Write a compact, concise 1 day meal plan for a single athlete`,
  promptInputsSpec: {
    "height": "The athlete's height in centimeters",
    "weight": "The athlete's weight in kilograms",
    "goal": "Goal of the athlete",
    "restrictions": "Dietary restrictions of the athlete"
  },
  outputFile: dataPath("dataset_2.json"),
  numCases: 3,
  reuseExisting: !regen,
});

// The prompt under test. Executed once per test case; returns the raw model output.
async function runPrompt(inputs: PromptInputs): Promise<string> {
  const prompt = `
Generate a one-day meal plan for an athlete that meets their dietary restrictions.

- Height: ${inputs.height}
- Weight: ${inputs.weight}
- Goal: ${inputs.goal}
- Dietary Restrictions: ${inputs.restrictions}
    
`;
  const messages: Messages = [];
  addMessage(messages, prompt, "user");
  return chat(messages);
}

await evaluator.runEvaluation({
  runPrompt,
  datasetFile: dataPath("dataset_2.json"),
  extraCriteria: `
The output should include:
- Daily caloric total
- Macronutrient breakdown
- Meals with exact foods, portions, and timing
`,
  jsonOutputFile: outputPath("output_2.json"),
  htmlOutputFile: outputPath("output_2.html"),
});

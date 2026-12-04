// Technique: structure prompts with XML tags to separate data from instructions.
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
  outputFile: dataPath("dataset_4.json"),
  numCases: 3,
  reuseExisting: !regen,
});

// The prompt under test. Executed once per test case; returns the raw model output.
async function runPrompt(inputs: PromptInputs): Promise<string> {
  const prompt = `
Generate a one-day meal plan for an athlete that meets their dietary restrictions.

<athlete_information>
- Height: ${inputs.height}
- Weight: ${inputs.weight}
- Goal: ${inputs.goal}
- Dietary Restrictions: ${inputs.restrictions}
</athlete_information>

Guidelines:
1. Include accurate daily caloric amount
2. Show protein, fat, and carb amounts
3. Specify when to eat each meal
4. Use only foods that fit restrictions
5. List all portion sizes in gram
6. Keep budget-friendly if mentioned
    
`;
  const messages: Messages = [];
  addMessage(messages, prompt, "user");
  return chat(messages);
}

await evaluator.runEvaluation({
  runPrompt,
  datasetFile: dataPath("dataset_4.json"),
  extraCriteria: `
The output should include:
- Daily caloric total
- Macronutrient breakdown
- Meals with exact foods, portions, and timing
`,
  jsonOutputFile: outputPath("output_4.json"),
  htmlOutputFile: outputPath("output_4.html"),
});

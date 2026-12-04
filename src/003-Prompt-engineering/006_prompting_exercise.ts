// Exercise: extract topics from scholarly articles into a JSON array.
import { addMessage, chat, type Messages } from "../shared/index.js";
import { PromptEvaluator, type PromptInputs } from "./evaluator.js";
import { dataPath, outputPath, regen } from "./paths.js";

// Increase maxConcurrentTasks for more concurrency, but beware of rate limit errors!
const evaluator = new PromptEvaluator(1);

await evaluator.generateDataset({
  taskDescription: `Extract topics out of a passage of text from a scholarly article into a JSON array of strings.`,
  promptInputsSpec: {
    "content": "One paragraph of text from a scholarly journal written in English"
  },
  outputFile: dataPath("dataset_6.json"),
  numCases: 3,
  reuseExisting: !regen,
});

// The prompt under test. Executed once per test case; returns the raw model output.
async function runPrompt(inputs: PromptInputs): Promise<string> {
  const prompt = `
Extract key topics mentioned from a passage of text from a scholarly journal into a JSON array of strings.

<text>
${inputs.content}
</text>

Follow these instructions:
1. Closely examine the provided text
2. Identify each topic mentioned
3. Add each topic to a JSON array
4. Respond with the JSON array. Do not provide any other text or commentary.
    
`;
  const messages: Messages = [];
  addMessage(messages, prompt, "user");
  return chat(messages);
}

await evaluator.runEvaluation({
  runPrompt,
  datasetFile: dataPath("dataset_6.json"),
  extraCriteria: `
- Contains a JSON array of strings, containing each topic mentioned in the article.
- The strings should contain only a topic without any extra commentary or explanation.
- Response should contain the JSON array and nothing else.
`,
  jsonOutputFile: outputPath("output_6.json"),
  htmlOutputFile: outputPath("output_6.html"),
});

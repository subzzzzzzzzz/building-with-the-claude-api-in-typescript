// Shared pieces for the four "Prompt Evaluation" notebooks, which are
// incremental versions of the same pipeline (skeleton -> model grader ->
// syntax grader -> full exercise). Each script just turns on more features.
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { addUserMessage, chatFenced, chatHaiku as chat, type Message } from "../lib/chat.js";
import { mean, parseJson } from "../lib/text.js";
import { gradeSyntax } from "../lib/validators.js";

const FENCE = "```";

export const DATASET_FILE = path.join(import.meta.dirname, "dataset.json");

export interface EvalTestCase {
  task: string;
  format?: "json" | "python" | "regex";
  solution_criteria?: string;
}

export interface EvalResult {
  output: string;
  test_case: EvalTestCase;
  score: number;
  reasoning?: string;
}

const DatasetSchema = z.array(
  z.object({
    task: z.string(),
    format: z.enum(["json", "python", "regex"]).optional(),
    solution_criteria: z.string().optional(),
  }),
);

const GradeSchema = z.object({
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  reasoning: z.string(),
  score: z.number(),
});

export interface Features {
  /** dataset items include `format` (json | python | regex) */
  format: boolean;
  /** dataset items include `solution_criteria`, injected into the grader prompt */
  criteria: boolean;
}

/** Ask the model for a 3-item AWS dataset (prefill + stop-sequence for clean JSON). */
export async function generateDataset(features: Features): Promise<EvalTestCase[]> {
  const fields = [
    `        "task": "Description of task",`,
    features.format ? `        "format": "json" or "python" or "regex",` : "",
    features.criteria ? `        "solution_criteria": "Criteria for evaluating the solution"` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const prompt = `
Generate a evaluation dataset for a prompt evaluation. The dataset will be used to evaluate prompts
that generate Python, JSON, or Regex specifically for AWS-related tasks. Generate an array of JSON objects,
each representing task that requires Python, JSON, or a Regex to complete.

Example output:
${FENCE}json
[
    {
${fields}
    },
    ...additional
]
${FENCE}

* Focus on tasks that can be solved by writing a single Python function, a single JSON object, or a regular expression.
* Focus on tasks that do not require writing much code

Please generate 3 objects.
`;

  const messages: Message[] = [];
  addUserMessage(messages, prompt);
  const text = await chatFenced(chat, messages, "json");
  return DatasetSchema.parse(parseJson(text));
}

/** Use the saved dataset unless `--generate` is passed (or none exists yet). */
export async function loadOrGenerateDataset(features: Features): Promise<EvalTestCase[]> {
  if (process.argv.includes("--generate") || !fs.existsSync(DATASET_FILE)) {
    console.log("Generating dataset...");
    const dataset = await generateDataset(features);
    fs.writeFileSync(DATASET_FILE, JSON.stringify(dataset, null, 2));
    return dataset;
  }
  return DatasetSchema.parse(JSON.parse(fs.readFileSync(DATASET_FILE, "utf8")));
}

/** Score a solution with an LLM judge; optionally include per-test-case criteria. */
export async function gradeByModel(
  testCase: EvalTestCase,
  output: string,
  { useCriteria }: { useCriteria: boolean },
) {
  const criteriaBlock = useCriteria
    ? `Output Format
Analyze the solution with the following solution criteria in the context of the task.
<criteria>
${testCase.solution_criteria}
</criteria>
Provide your evaluation`
    : `Output Format
Provide your evaluation`;

  const evalPrompt = `
You are an expert AWS code reviewer. Your task is to evaluate the following AI-generated solution.

Original Task:
<task>
${testCase.task}
</task>

Solution to Evaluate:
<solution>
${output}
</solution>

${criteriaBlock} as a structured JSON object with the following fields, in this specific order:
- "strengths": An array of 1-3 key strengths
- "weaknesses": An array of 1-3 key areas for improvement
- "reasoning": A concise explanation of your overall assessment
- "score": A number between 1-10

Respond with JSON. Keep your response concise and direct.
Example response shape:
{
    "strengths": string[],
    "weaknesses": string[],
    "reasoning": string,
    "score": number
}
    `;

  const messages: Message[] = [];
  addUserMessage(messages, evalPrompt);
  const text = await chatFenced(chat, messages, "json");
  return GradeSchema.parse(parseJson(text));
}

/** The prompt under test. `constrained` = "only Python/JSON/Regex" + ```code prefill. */
export async function runPrompt(testCase: EvalTestCase, { constrained }: { constrained: boolean }) {
  const messages: Message[] = [];

  if (!constrained) {
    addUserMessage(messages, `\nPlease solve the following task:\n\n${testCase.task}\n`);
    return chat(messages);
  }

  addUserMessage(
    messages,
    `
Please solve the following task:

${testCase.task}

* Respond only with Python, JSON, or a plain Regex
* Do not add any comments or commentary or explanation
`,
  );
  return chatFenced(chat, messages, "code");
}

export interface PipelineOptions {
  /** run the model grader (otherwise every case gets a placeholder score of 10) */
  modelGrader: boolean;
  /** pass solution_criteria to the grader */
  useCriteria: boolean;
  /** also score syntax validity and average it with the model score */
  syntaxGrader: boolean;
  /** constrain the prompt under test to code-only output */
  constrainedPrompt: boolean;
}

export async function runTestCase(testCase: EvalTestCase, opts: PipelineOptions): Promise<EvalResult> {
  const output = await runPrompt(testCase, { constrained: opts.constrainedPrompt });

  if (!opts.modelGrader) {
    return { output, test_case: testCase, score: 10 }; // TODO in the original: grade the result
  }

  const grade = await gradeByModel(testCase, output, { useCriteria: opts.useCriteria });
  let score = grade.score;

  if (opts.syntaxGrader) {
    const syntax = gradeSyntax(output, testCase.format ?? "regex");
    // null = couldn't validate (no Python): fall back to the model score alone
    if (syntax !== null) score = (grade.score + syntax) / 2;
  }

  return { output, test_case: testCase, score, reasoning: grade.reasoning };
}

/** Sequential, like the notebooks (no concurrency). */
export async function runEval(dataset: EvalTestCase[], opts: PipelineOptions): Promise<EvalResult[]> {
  const results: EvalResult[] = [];
  for (const testCase of dataset) {
    results.push(await runTestCase(testCase, opts));
  }
  if (opts.modelGrader) {
    console.log(`Average score: ${mean(results.map((r) => r.score))}`);
  }
  return results;
}

export async function main(features: Features, opts: PipelineOptions): Promise<void> {
  const dataset = await loadOrGenerateDataset(features);
  const results = await runEval(dataset, opts);
  console.log(JSON.stringify(results, null, 2));
}

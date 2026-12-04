// Shared pieces for the module-002 eval scripts (the notebooks re-paste these in every file).
import { spawnSync } from "node:child_process";
import { chat, HAIKU, mean, type Messages } from "../shared/index.js";

export interface TestCase {
  task: string;
  format?: "json" | "python" | "regex";
  solution_criteria?: string;
}
export interface EvalResult {
  output: string;
  test_case: TestCase;
  score: number;
  reasoning?: string;
}
export interface ModelGrade {
  strengths: string[];
  weaknesses: string[];
  reasoning: string;
  score: number;
}

/** Haiku-based chat with the eval notebooks' defaults. */
export const evalChat = (messages: Messages, stopSequences: string[] = []) =>
  chat(messages, { model: HAIKU, stopSequences });

export async function generateDataset(opts: { withFormat?: boolean; withCriteria?: boolean } = {}): Promise<TestCase[]> {
  const fields = [
    `        "task": "Description of task"`,
    ...(opts.withFormat ? [`        "format": "json" or "python" or "regex"`] : []),
    ...(opts.withCriteria ? [`        "solution_criteria": "Key criteria for evaluating the solution"`] : []),
  ].join(",\n");

  const prompt = `
Generate a evaluation dataset for a prompt evaluation. The dataset will be used to evaluate prompts
that generate Python, JSON, or Regex specifically for AWS-related tasks. Generate an array of JSON objects,
each representing task that requires Python, JSON, or a Regex to complete.

Example output:
\`\`\`json
[
    {
${fields}
    },
    ...additional
]
\`\`\`

* Focus on tasks that can be solved by writing a single Python function, a single JSON object, or a regular expression.
* Focus on tasks that do not require writing much code

Please generate 3 objects.
`;
  const messages: Messages = [
    { role: "user", content: prompt },
    { role: "assistant", content: "```json" },
  ];
  return JSON.parse(await evalChat(messages, ["```"]));
}

export async function gradeByModel(testCase: TestCase, output: string, useCriteria = false): Promise<ModelGrade> {
  const criteria = useCriteria
    ? `
Criteria you should use to evaluate the solution:
<criteria>
${testCase.solution_criteria}
</criteria>

`
    : "";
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
${criteria}
Output Format
Provide your evaluation as a structured JSON object with the following fields, in this specific order:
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
  const messages: Messages = [
    { role: "user", content: evalPrompt },
    { role: "assistant", content: "```json" },
  ];
  return JSON.parse(await evalChat(messages, ["```"]));
}

/** Plain prompt (modules 002/002, 002/003). */
export function runPromptPlain(testCase: TestCase): Promise<string> {
  const prompt = `
Please solve the following task:

${testCase.task}
`;
  return evalChat([{ role: "user", content: prompt }]);
}

/** Constrained prompt: code only, prefilled with ```code and stopped at the closing fence. */
export function runPromptCodeOnly(testCase: TestCase): Promise<string> {
  const prompt = `
Please solve the following task:

${testCase.task}

* Respond only with Python, JSON, or a plain Regex
* Do not add any comments or commentary or explanation
`;
  return evalChat(
    [
      { role: "user", content: prompt },
      { role: "assistant", content: "```code" },
    ],
    ["```"],
  );
}

// ---- code-based grading -------------------------------------------------------------------

export function validateJson(text: string): number {
  try {
    JSON.parse(text.trim());
    return 10;
  } catch {
    return 0;
  }
}

/**
 * Python has no JS-native parser, so we ask a local `python` to run `ast.parse`.
 * If no Python is installed the check is skipped (returns 10) with a warning.
 */
export function validatePython(text: string): number {
  for (const exe of ["python3", "python", "py"]) {
    const r = spawnSync(exe, ["-c", "import ast,sys; ast.parse(sys.stdin.read())"], { input: text.trim(), encoding: "utf8" });
    if (r.error) continue;
    return r.status === 0 ? 10 : 0;
  }
  console.warn("No python executable found: skipping Python syntax validation");
  return 10;
}

export function validateRegex(text: string): number {
  try {
    new RegExp(text.trim());
    return 10;
  } catch {
    return 0;
  }
}

export function gradeSyntax(response: string, testCase: TestCase): number {
  switch (testCase.format) {
    case "json":
      return validateJson(response);
    case "python":
      return validatePython(response);
    default:
      return validateRegex(response);
  }
}

// ---- eval runner ----------------------------------------------------------------------------

export async function runEval(
  dataset: TestCase[],
  runTestCase: (tc: TestCase) => Promise<EvalResult>,
  { logAverage = true } = {},
): Promise<EvalResult[]> {
  const results: EvalResult[] = [];
  for (const tc of dataset) results.push(await runTestCase(tc));
  if (logAverage) console.log(`Average score: ${mean(results.map((r) => r.score))}`);
  return results;
}

// TypeScript port of the PromptEvaluator class from module 003.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { chat, HAIKU, mapLimit, mean, dedent, render, type Messages } from "../shared/index.js";
import { generatePromptEvaluationReport } from "./report.js";

export type PromptInputs = Record<string, string>;

export interface TestCase {
  prompt_inputs: PromptInputs;
  solution_criteria: string[];
  task_description: string;
  scenario: string;
}

export interface EvaluationResult {
  output: string;
  test_case: TestCase;
  score: number;
  reasoning: string;
}

const writeFile = (path: string, data: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data, "utf8");
};

/** Prefill ```json, stop at the closing fence, parse. */
async function jsonChat<T>(prompt: string, opts: { system?: string; temperature: number }): Promise<T> {
  const messages: Messages = [
    { role: "user", content: prompt },
    { role: "assistant", content: "```json" },
  ];
  const text = await chat(messages, { model: HAIKU, stopSequences: ["```"], ...opts });
  return JSON.parse(text) as T;
}

/** Logs a "Done X/N" message each time another 20% milestone is crossed. */
function progressLogger(total: number, label: string) {
  let completed = 0;
  let last = 0;
  return () => {
    completed++;
    const milestone = Math.floor(((completed / total) * 100) / 20) * 20;
    if (milestone > last) {
      console.log(`${label} ${completed}/${total} test cases`);
      last = milestone;
    }
  };
}

export class PromptEvaluator {
  constructor(public maxConcurrentTasks = 3) {}

  async generateUniqueIdeas(taskDescription: string, promptInputsSpec: PromptInputs, numCases: number): Promise<string[]> {
    const prompt = `
        Generate {num_cases} unique, diverse ideas for testing a prompt that accomplishes this task:

        <task_description>
        {task_description}
        </task_description>

        The prompt will receive the following inputs
        <prompt_inputs>
        {prompt_inputs_spec}
        </prompt_inputs>

        Each idea should represent a distinct scenario or example that tests different aspects of the task.

        Output Format:
        Provide your response as a structured JSON array where each item is a brief description of the idea.

        Example:
        \`\`\`json
        [
            "Testing with technical computer science terminology",
            "Testing with medical research findings",
            "Testing with complex mathematical concepts",
            ...
        ]
        \`\`\`

        Ensure each idea is:
        - Clearly distinct from the others
        - Relevant to the task description
        - Specific enough to guide generation of a full test case
        - Quick to solve without requiring extensive computation or multi-step processing
        - Solvable with no more than 400 tokens of output

        Remember, only generate {num_cases} unique ideas
        `;

    let exampleInputs = "";
    for (const [key, value] of Object.entries(promptInputsSpec)) {
      exampleInputs += `"${key}": str # ${value.replaceAll("\n", "\\n")},`;
    }

    return jsonChat<string[]>(
      render(dedent(prompt), {
        task_description: taskDescription,
        num_cases: numCases,
        prompt_inputs_spec: exampleInputs,
      }),
      {
        system: "You are a test scenario designer specialized in creating diverse, unique testing scenarios.",
        temperature: 1.0,
      },
    );
  }

  async generateTestCase(taskDescription: string, idea: string, promptInputsSpec: PromptInputs = {}): Promise<TestCase> {
    let exampleInputs = "";
    for (const [key, value] of Object.entries(promptInputsSpec)) {
      exampleInputs += `"${key}": "EXAMPLE_VALUE", // ${value.replaceAll("\n", "\\n")}\n`;
    }
    const allowedKeys = Object.keys(promptInputsSpec).map((k) => `"${k}"`).join(", ");

    const prompt = `
        Generate a single detailed test case for a prompt evaluation based on:

        <task_description>
        {task_description}
        </task_description>

        <specific_idea>
        {idea}
        </specific_idea>

        <allowed_input_keys>
        {allowed_keys}
        </allowed_input_keys>

        Output Format:
        \`\`\`json
        {{
            "prompt_inputs": {{
            {example_prompt_inputs}
            }},
            "solution_criteria": ["criterion 1", "criterion 2", ...] // Concise list of criteria for evaluating the solution, 1 to 4 items
        }}
        \`\`\`

        IMPORTANT REQUIREMENTS:
        - You MUST ONLY use these exact input keys in your prompt_inputs: {allowed_keys}
        - Do NOT add any additional keys to prompt_inputs
        - All keys listed in allowed_input_keys must be included in your response
        - Make the test case realistic and practically useful
        - Include measurable, concise solution criteria
        - The solution criteria should ONLY address the direct requirements of the task description and the generated prompt_inputs
        - Avoid over-specifying criteria with requirements that go beyond the core task
        - Keep solution criteria simple, focused, and directly tied to the fundamental task
        - The test case should be tailored to the specific idea provided
        - Quick to solve without requiring extensive computation or multi-step processing
        - Solvable with no more than 400 tokens of output
        - DO NOT include any fields beyond those specified in the output format

        Here's an example of a sample input with an ideal output:
        <sample_input>
        <sample_task_description>
        Extract topics out of a passage of text
        </sample_task_description>
        <sample_specific_idea>
        Testing with a text that contains multiple nested topics and subtopics (e.g., a passage about renewable energy that covers solar power economics, wind turbine technology, and policy implications simultaneously)
        </sample_specific_idea>

        <sample_allowed_input_keys>
        "content"
        </sample_allowed_input_keys>
        </sample_input>
        <ideal_output>
        \`\`\`json
        {
            "prompt_inputs": {
                "content": "The transition to renewable energy encompasses numerous interdependent dimensions. Solar photovoltaic technology has seen dramatic cost reductions, with panel efficiency improving 24% since 2010 while manufacturing costs declined by 89%, making it economically competitive with fossil fuels in many markets. Concurrently, wind energy has evolved through innovative turbine designs featuring carbon-fiber composite blades and advanced control systems that increase energy capture by 35% in low-wind conditions."
            },
            "solution_criteria": [
                "Includes all topics mentioned"
            ]
        }
        \`\`\`
        </ideal_output>
        This is ideal output because the solution criteria is concise and doesn't ask for anything outside of the scope of the task description.
        `;

    const tc = await jsonChat<Pick<TestCase, "prompt_inputs" | "solution_criteria">>(
      render(dedent(prompt), {
        allowed_keys: allowedKeys,
        task_description: taskDescription,
        idea,
        example_prompt_inputs: exampleInputs,
      }),
      { system: "You are a test case creator specializing in designing evaluation scenarios.", temperature: 0.7 },
    );
    return { ...tc, task_description: taskDescription, scenario: idea };
  }

  async generateDataset(opts: {
    taskDescription: string;
    promptInputsSpec?: PromptInputs;
    numCases?: number;
    outputFile: string;
    /** Skip generation and reuse outputFile if it already exists. */
    reuseExisting?: boolean;
  }): Promise<TestCase[]> {
    const { taskDescription, promptInputsSpec = {}, numCases = 1, outputFile } = opts;
    if (opts.reuseExisting && existsSync(outputFile)) {
      console.log(`Reusing existing dataset ${outputFile} (pass --regen to regenerate)`);
      return JSON.parse(readFileSync(outputFile, "utf8"));
    }

    const ideas = await this.generateUniqueIdeas(taskDescription, promptInputsSpec, numCases);
    const tick = progressLogger(ideas.length, "Generated");

    const settled = await mapLimit(ideas, this.maxConcurrentTasks, async (idea) => {
      try {
        const tc = await this.generateTestCase(taskDescription, idea, promptInputsSpec);
        tick();
        return tc;
      } catch (e) {
        console.log(`Error generating test case: ${e}`);
        return null;
      }
    });
    const dataset = settled.filter((x): x is TestCase => x !== null);
    writeFile(outputFile, JSON.stringify(dataset, null, 2));
    return dataset;
  }

  async gradeOutput(
    testCase: TestCase,
    output: string,
    extraCriteria?: string,
  ): Promise<{ strengths: string[]; weaknesses: string[]; reasoning: string; score: number }> {
    let promptInputs = "";
    for (const [key, value] of Object.entries(testCase.prompt_inputs)) {
      promptInputs += `"${key}":"${String(value).replaceAll("\n", "\\n")}",\n`;
    }

    let extraSection = "";
    if (extraCriteria) {
      extraSection = render(
        dedent(`
            Mandatory Requirements - ANY VIOLATION MEANS AUTOMATIC FAILURE (score of 3 or lower):
            <extra_important_criteria>
            {extra_criteria}
            </extra_important_criteria>
            `),
        { extra_criteria: extraCriteria },
      );
    }

    const template = `
        Your task is to evaluate the following AI-generated solution with EXTREME RIGOR.

        Original task description:
        <task_description>
        {task_description}
        </task_description>

        Original task inputs:
        <task_inputs>
        {{ {prompt_inputs} }}
        </task_inputs>

        Solution to Evaluate:
        <solution>
        {output}
        </solution>

        Criteria you should use to evaluate the solution:
        <criteria>
        {solution_criteria}
        </criteria>

        {extra_criteria_section}

        Scoring Guidelines:
        * Score 1-3: Solution fails to meet one or more MANDATORY requirements
        * Score 4-6: Solution meets all mandatory requirements but has significant deficiencies in secondary criteria
        * Score 7-8: Solution meets all mandatory requirements and most secondary criteria, with minor issues
        * Score 9-10: Solution meets all mandatory and secondary criteria

        IMPORTANT SCORING INSTRUCTIONS:
        * Grade the output based ONLY on the listed criteria. Do not add your own extra requirements.
        * If a solution meets all of the mandatory and secondary criteria give it a 10
        * Don't complain that the solution "only" meets the mandatory and secondary criteria. Solutions shouldn't go above and beyond - they should meet the exact listed criteria.
        * ANY violation of a mandatory requirement MUST result in a score of 3 or lower
        * The full 1-10 scale should be utilized - don't hesitate to give low scores when warranted

        Output Format
        Provide your evaluation as a structured JSON object with the following fields, in this specific order:
        - "strengths": An array of 1-3 key strengths
        - "weaknesses": An array of 1-3 key areas for improvement
        - "reasoning": A concise explanation of your overall assessment
        - "score": A number between 1-10

        Respond with JSON. Keep your response concise and direct.
        Example response shape:
        {{
            "strengths": string[],
            "weaknesses": string[],
            "reasoning": string,
            "score": number
        }}
        `;

    const prompt = render(dedent(template), {
      task_description: testCase.task_description,
      prompt_inputs: promptInputs,
      output,
      solution_criteria: testCase.solution_criteria.join("\n"),
      extra_criteria_section: extraSection,
    });
    return jsonChat(prompt, { temperature: 0.0 });
  }

  async runTestCase(
    testCase: TestCase,
    runPrompt: (inputs: PromptInputs) => Promise<string>,
    extraCriteria?: string,
  ): Promise<EvaluationResult> {
    const output = await runPrompt(testCase.prompt_inputs);
    const grade = await this.gradeOutput(testCase, output, extraCriteria);
    return { output, test_case: testCase, score: grade.score, reasoning: grade.reasoning };
  }

  async runEvaluation(opts: {
    runPrompt: (inputs: PromptInputs) => Promise<string>;
    datasetFile: string;
    extraCriteria?: string;
    jsonOutputFile?: string;
    htmlOutputFile?: string;
  }): Promise<EvaluationResult[]> {
    const dataset: TestCase[] = JSON.parse(readFileSync(opts.datasetFile, "utf8"));
    const tick = progressLogger(dataset.length, "Graded");

    const results = await mapLimit(dataset, this.maxConcurrentTasks, async (tc) => {
      const r = await this.runTestCase(tc, opts.runPrompt, opts.extraCriteria);
      tick();
      return r;
    });

    console.log(`Average score: ${mean(results.map((r) => r.score))}`);
    writeFile(opts.jsonOutputFile ?? "output.json", JSON.stringify(results, null, 2));
    writeFile(opts.htmlOutputFile ?? "output.html", generatePromptEvaluationReport(results));
    return results;
  }
}

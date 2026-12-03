import fs from "node:fs";
import { z } from "zod";
import {
  addUserMessage,
  chatFenced,
  chatHaiku,
  type ChatFn,
  type Message,
} from "./chat.js";
import { makeProgressLogger, runPool } from "./pool.js";
import {
  generatePromptEvaluationReport,
  type EvaluationResult,
  type TestCase,
} from "./report.js";
import { dedent, mean, parseJson, render } from "./text.js";

const FENCE = "```";

const IdeasSchema = z.array(z.string());

const TestCaseSchema = z.object({
  prompt_inputs: z.record(z.string(), z.string()),
  solution_criteria: z.array(z.string()),
});

const GradeSchema = z.object({
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  reasoning: z.string(),
  score: z.number(),
});

export type RunPromptFn = (promptInputs: Record<string, string>) => Promise<string>;

export interface GenerateDatasetOptions {
  taskDescription: string;
  promptInputsSpec: Record<string, string>;
  numCases?: number;
  outputFile?: string;
}

export interface RunEvaluationOptions {
  runPrompt: RunPromptFn;
  datasetFile: string;
  extraCriteria?: string;
  jsonOutputFile?: string;
  htmlOutputFile?: string;
}

/**
 * Port of the notebook's `PromptEvaluator`: generates a test dataset with the
 * model, runs a prompt over it, and grades every output with an LLM judge.
 */
export class PromptEvaluator {
  private readonly maxConcurrentTasks: number;
  private readonly chat: ChatFn;

  constructor({ maxConcurrentTasks = 3, chat = chatHaiku }: { maxConcurrentTasks?: number; chat?: ChatFn } = {}) {
    this.maxConcurrentTasks = maxConcurrentTasks;
    this.chat = chat;
  }

  render = render;

  async generateUniqueIdeas(
    taskDescription: string,
    promptInputsSpec: Record<string, string>,
    numCases: number,
  ): Promise<string[]> {
    const prompt = `
        Generate {num_cases} unique, diverse ideas for testing a prompt that accomplishes this task:

        <task_description>
        {task_description}
        </task_description>

        The prompt will receive the following inputs
        <prompt_inputs>
        {prompt_inputs}
        </prompt_inputs>

        Each idea should represent a distinct scenario or example that tests different aspects of the task.

        Output Format:
        Provide your response as a structured JSON array where each item is a brief description of the idea.

        Example:
        ${FENCE}json
        [
            "Testing with technical computer science terminology",
            "Testing with medical research findings",
            "Testing with complex mathematical concepts",
            ...
        ]
        ${FENCE}

        Ensure each idea is:
        - Clearly distinct from the others
        - Relevant to the task description
        - Specific enough to guide generation of a full test case
        - Quick to solve without requiring extensive computation or multi-step processing
        - Solvable with no more than 400 tokens of output

        Remember, only generate {num_cases} unique ideas
        `;

    // The original notebook built this string but its template referenced
    // {prompt_inputs_spec}, so the spec never reached the model. Fixed here.
    const examplePromptInputs = Object.entries(promptInputsSpec)
      .map(([key, value]) => `"${key}": str # ${value.replaceAll("\n", "\\n")},`)
      .join("");

    const messages: Message[] = [];
    addUserMessage(messages, render(dedent(prompt), {
      task_description: taskDescription,
      num_cases: numCases,
      prompt_inputs: examplePromptInputs,
    }));

    const text = await chatFenced(this.chat, messages, "json", {
      system: "You are a test scenario designer specialized in creating diverse, unique testing scenarios.",
      temperature: 1.0,
    });
    return IdeasSchema.parse(parseJson(text));
  }

  async generateTestCase(
    taskDescription: string,
    idea: string,
    promptInputsSpec: Record<string, string> = {},
  ): Promise<TestCase> {
    const examplePromptInputs = Object.entries(promptInputsSpec)
      .map(([key, value]) => `"${key}": "EXAMPLE_VALUE", // ${value.replaceAll("\n", "\\n")}\n`)
      .join("");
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
        ${FENCE}json
        {{
            "prompt_inputs": {{
            {example_prompt_inputs}
            }},
            "solution_criteria": ["criterion 1", "criterion 2", ...] // Concise list of criteria for evaluating the solution, 1 to 4 items
        }}
        ${FENCE}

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
        ${FENCE}json
        {
            "prompt_inputs": {
                "content": "The transition to renewable energy encompasses numerous interdependent dimensions. Solar photovoltaic technology has seen dramatic cost reductions, with panel efficiency improving 24% since 2010 while manufacturing costs declined by 89%, making it economically competitive with fossil fuels in many markets. Concurrently, wind energy has evolved through innovative turbine designs featuring carbon-fiber composite blades and advanced control systems that increase energy capture by 35% in low-wind conditions."
            },
            "solution_criteria": [
                "Includes all topics mentioned"
            ]
        }
        ${FENCE}
        </ideal_output>
        This is ideal output because the solution criteria is concise and doesn't ask for anything outside of the scope of the task description.
        `;

    const messages: Message[] = [];
    addUserMessage(messages, render(dedent(prompt), {
      allowed_keys: allowedKeys,
      task_description: taskDescription,
      idea,
      example_prompt_inputs: examplePromptInputs,
    }));

    const text = await chatFenced(this.chat, messages, "json", {
      system: "You are a test case creator specializing in designing evaluation scenarios.",
      temperature: 0.7,
    });
    const parsed = TestCaseSchema.parse(parseJson(text));
    return { ...parsed, task_description: taskDescription, scenario: idea };
  }

  async generateDataset({
    taskDescription,
    promptInputsSpec,
    numCases = 1,
    outputFile = "dataset.json",
  }: GenerateDatasetOptions): Promise<TestCase[]> {
    const ideas = await this.generateUniqueIdeas(taskDescription, promptInputsSpec, numCases);

    const dataset: TestCase[] = [];
    const logProgress = makeProgressLogger(ideas.length, "Generated");

    await runPool(
      ideas,
      this.maxConcurrentTasks,
      (idea) => this.generateTestCase(taskDescription, idea, promptInputsSpec),
      (outcome) => {
        if (outcome.ok) {
          logProgress();
          dataset.push(outcome.value);
        } else {
          console.error(`Error generating test case: ${(outcome.error as Error).message}`);
        }
      },
    );

    fs.writeFileSync(outputFile, JSON.stringify(dataset, null, 2));
    return dataset;
  }

  async gradeOutput(
    testCase: TestCase,
    output: string,
    extraCriteria?: string,
  ): Promise<z.infer<typeof GradeSchema>> {
    const promptInputs = Object.entries(testCase.prompt_inputs)
      .map(([key, value]) => `"${key}":"${value.replaceAll("\n", "\\n")}",\n`)
      .join("");

    let extraCriteriaSection = "";
    if (extraCriteria) {
      const template = `
            Mandatory Requirements - ANY VIOLATION MEANS AUTOMATIC FAILURE (score of 3 or lower):
            <extra_important_criteria>
            {extra_criteria}
            </extra_important_criteria>
            `;
      extraCriteriaSection = render(dedent(template), { extra_criteria: extraCriteria });
    }

    const evalTemplate = `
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

    const messages: Message[] = [];
    addUserMessage(messages, render(dedent(evalTemplate), {
      task_description: testCase.task_description,
      prompt_inputs: promptInputs,
      output,
      solution_criteria: testCase.solution_criteria.join("\n"),
      extra_criteria_section: extraCriteriaSection,
    }));

    const text = await chatFenced(this.chat, messages, "json", { temperature: 0.0 });
    return GradeSchema.parse(parseJson(text));
  }

  async runTestCase(
    testCase: TestCase,
    runPrompt: RunPromptFn,
    extraCriteria?: string,
  ): Promise<EvaluationResult> {
    const output = await runPrompt(testCase.prompt_inputs);
    const grade = await this.gradeOutput(testCase, output, extraCriteria);
    return { output, test_case: testCase, score: grade.score, reasoning: grade.reasoning };
  }

  async runEvaluation({
    runPrompt,
    datasetFile,
    extraCriteria,
    jsonOutputFile = "output.json",
    htmlOutputFile = "output.html",
  }: RunEvaluationOptions): Promise<EvaluationResult[]> {
    const dataset = JSON.parse(fs.readFileSync(datasetFile, "utf8")) as TestCase[];

    const results: EvaluationResult[] = [];
    const logProgress = makeProgressLogger(dataset.length, "Graded");
    let firstError: unknown;

    await runPool(
      dataset,
      this.maxConcurrentTasks,
      (testCase) => this.runTestCase(testCase, runPrompt, extraCriteria),
      (outcome) => {
        if (outcome.ok) {
          logProgress();
          results.push(outcome.value);
        } else {
          firstError ??= outcome.error;
        }
      },
    );
    // Like the notebook (future.result() re-raises), a failed case aborts the run.
    if (firstError) throw firstError;

    console.log(`Average score: ${mean(results.map((r) => r.score))}`);

    fs.writeFileSync(jsonOutputFile, JSON.stringify(results, null, 2));
    fs.writeFileSync(htmlOutputFile, generatePromptEvaluationReport(results), "utf8");
    return results;
  }
}

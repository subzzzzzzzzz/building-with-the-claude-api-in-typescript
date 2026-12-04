// Model-based grading: a second Claude call scores the first one's output.
import { readJson } from "../shared/index.js";
import { gradeByModel, runEval, runPromptPlain, type TestCase } from "./lib.js";
import { dataPath } from "./paths.js";

const dataset = readJson<TestCase[]>(dataPath("dataset.json"));

const results = await runEval(dataset, async (test_case) => {
  const output = await runPromptPlain(test_case);
  const grade = await gradeByModel(test_case, output);
  return { output, test_case, score: grade.score, reasoning: grade.reasoning };
});
console.log(JSON.stringify(results, null, 2));

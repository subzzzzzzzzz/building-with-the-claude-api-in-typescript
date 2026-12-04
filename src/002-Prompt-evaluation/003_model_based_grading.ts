// Model-based grading: a second Claude call scores the first one's output.
import { readJson } from "../shared/index";
import { gradeByModel, runEval, runPromptPlain, type TestCase } from "./lib";
import { dataPath } from "./paths";

const dataset = readJson<TestCase[]>(dataPath("dataset.json"));

const results = await runEval(dataset, async (test_case) => {
  const output = await runPromptPlain(test_case);
  const grade = await gradeByModel(test_case, output);
  return { output, test_case, score: grade.score, reasoning: grade.reasoning };
});
console.log(JSON.stringify(results, null, 2));

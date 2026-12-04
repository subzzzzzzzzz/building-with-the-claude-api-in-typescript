// Exercise: give the model grader per-case `solution_criteria` as extra context.
import { readJson } from "../shared/index";
import { gradeByModel, gradeSyntax, runEval, runPromptCodeOnly, type TestCase } from "./lib";
import { dataPath } from "./paths";

const dataset = readJson<TestCase[]>(dataPath("dataset_exercise.json"));

const results = await runEval(dataset, async (test_case) => {
  const output = await runPromptCodeOnly(test_case);
  const grade = await gradeByModel(test_case, output, true);
  const syntaxScore = gradeSyntax(output, test_case);
  return {
    output,
    test_case,
    score: (grade.score + syntaxScore) / 2,
    reasoning: grade.reasoning,
  };
});
console.log(JSON.stringify(results, null, 2));

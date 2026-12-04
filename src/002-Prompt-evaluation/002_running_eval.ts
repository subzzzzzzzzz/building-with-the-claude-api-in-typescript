// A minimal eval loop: run_prompt -> run_test_case (grading is a TODO, fixed score) -> run_eval.
import { readJson } from "../shared/index";
import { runEval, runPromptPlain, type TestCase } from "./lib";
import { dataPath } from "./paths";

const dataset = readJson<TestCase[]>(dataPath("dataset.json"));

const results = await runEval(
  dataset,
  async (test_case) => {
    const output = await runPromptPlain(test_case);
    const score = 10; // TODO - grading
    return { output, test_case, score };
  },
  { logAverage: false },
);
console.log(JSON.stringify(results, null, 2));

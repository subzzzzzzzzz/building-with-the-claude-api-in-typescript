// Prompt engineering workflow: generate a test dataset, run a prompt over it
// with bounded concurrency, grade each output with an LLM judge, write a report.
//
//   npm run eng:prompting                 # reuse dataset.json, re-run + grade
//   npm run eng:prompting -- --generate   # also regenerate dataset.json first
import fs from "node:fs";
import path from "node:path";
import { addUserMessage, chatHaiku as chat, type Message } from "../lib/chat.js";
import { PromptEvaluator } from "../lib/evaluator.js";

const here = import.meta.dirname;
const datasetFile = path.join(here, "dataset.json");

// Increase maxConcurrentTasks for more concurrency, but beware of rate limits!
const evaluator = new PromptEvaluator({ maxConcurrentTasks: 1 });

if (process.argv.includes("--generate") || !fs.existsSync(datasetFile)) {
  await evaluator.generateDataset({
    // The purpose or goal of the prompt you're testing
    taskDescription: "Write a compact, concise 1 day meal plan for a single athlete.",
    // The inputs your prompt requires
    promptInputsSpec: {
      height: "Athlete height in cm",
      weight: "Athlete weight in kg",
      goal: "Athlete goal (e.g. weight loss, muscle gain, endurance, strength)",
      restrictions: "Dietary restrictions (e.g. vegan, vegetarian, keto, etc.)",
    },
    outputFile: datasetFile,
    // Keep low if you hit rate limits
    numCases: 3,
  });
}

// The prompt under test: executed once per test case, returns the raw model output.
async function runPrompt(promptInputs: Record<string, string>): Promise<string> {
  const prompt = `
        Generate a one-day meal plan for an athlete that meets their dietary restrictions and goals.

        <athlete_information>
        - Height: ${promptInputs.height}
        - Weight: ${promptInputs.weight}
        - Goal: ${promptInputs.goal}
        - Restrictions: ${promptInputs.restrictions}
        </athlete_information>

        Guidelines:
        1. Include accurate daily calorie amount
        2. Show protein, fat, and carb amounts
        3. Specify when to eat each meal
        4. Use only foods that fit restrictions
        5. List all portion sizes in grams
        6. Keep budget-friendly if possible

        Here is an example with a sample input and an ideal output:
        <sample_input>
            height: 180 cm
            weight: 85 kg
            goal: strength
            restrictions: none
        </sample_input>
        <ideal_output>
        # One-Day Strength Training Meal Plan
        ## For 180 cm, 85 kg Male Athlete

        ---

        ## **Daily Nutritional Target**
        - **Calories:** 3,100 kcal
        - **Protein:** 170g (55%)
        - **Carbohydrates:** 380g (49%)
        - **Fat:** 75g (22%)

        *Based on moderate activity level with strength training focus*

        ---

        ## **BREAKFAST** (7:00 AM)
        *Pre-workout fuel | 850 kcal | P: 35g | C: 115g | F: 20g*

        - Oatmeal: 100g dry
        - Banana: 150g
        - Whole milk: 250ml
        - Honey: 20g
        - Almonds: 25g

        ---

        ## **MID-MORNING SNACK** (10:00 AM)
        *Post-workout recovery | 400 kcal | P: 40g | C: 40g | F: 8g*

        - Greek yogurt (0% fat): 200g
        - Granola: 40g
        - Blueberries: 80g
        - Whey protein powder: 30g (1 scoop)

        ---

        ## **LUNCH** (1:00 PM)
        *Main meal | 950 kcal | P: 55g | C: 120g | F: 25g*

        - Grilled chicken breast: 200g
        - Brown rice: 180g cooked
        - Broccoli: 150g
        - Olive oil: 15ml
        - Salt & pepper to taste

        ---

        ## **AFTERNOON SNACK** (4:00 PM)
        *Energy boost | 350 kcal | P: 25g | C: 45g | F: 8g*

        - Turkey breast: 100g
        - Whole wheat bread: 80g (2 slices)
        - Peanut butter: 15g
        - Apple: 180g

        ---

        ## **DINNER** (7:00 PM)
        *Recovery meal | 550 kcal | P: 35g | C: 60g | F: 14g*

        - Lean ground beef (90/10): 150g
        - Sweet potato: 200g
        - Mixed vegetables (carrots, spinach): 150g
        - Avocado: 50g

        ---

        ## **KEY NOTES**
        ✓ High protein spread throughout day for muscle synthesis
        ✓ Carbs timed around training session
        ✓ Balanced micronutrients from whole foods
        ✓ Hydration: Minimum 3-4 liters water daily
        ✓ Budget-friendly with staple ingredients
    </ideal_output>
    This solution meets all mandatory requirements with clear presentation of daily totals, macronutrient breakdown, and detailed meals with portions and timing. It exceeds the minimum meal count (5 vs. 4 required) and provides excellent micronutrient density through whole foods. Protein intake is appropriately calibrated for strength training. The primary limitation is that caloric intake sits slightly below the optimal upper range for muscle gain, though it remains within acceptable parameters. The solution is well-structured, practical, and nutritionally sound for the stated goal.
    `;

  const messages: Message[] = [];
  addUserMessage(messages, prompt);
  return chat(messages);
}

await evaluator.runEvaluation({
  runPrompt,
  datasetFile,
  jsonOutputFile: path.join(here, "output.json"),
  htmlOutputFile: path.join(here, "output.html"),
  extraCriteria: `
        The output should include:
        - Daily caloric total
        - Macronutrient breakdown
        - Meal with exact foods, portions and timing
 `,
});

// Technique: one-shot / multi-shot examples (sample input + ideal output).
import { addMessage, chat, type Messages } from "../shared/index.js";
import { PromptEvaluator, type PromptInputs } from "./evaluator.js";
import { dataPath, outputPath, regen } from "./paths.js";

// Increase maxConcurrentTasks for more concurrency, but beware of rate limit errors!
const evaluator = new PromptEvaluator(1);

await evaluator.generateDataset({
  taskDescription: `Write a compact, concise 1 day meal plan for a single athlete`,
  promptInputsSpec: {
    "height": "The athlete's height in centimeters",
    "weight": "The athlete's weight in kilograms",
    "goal": "Goal of the athlete",
    "restrictions": "Dietary restrictions of the athlete"
  },
  outputFile: dataPath("dataset_5.json"),
  numCases: 3,
  reuseExisting: !regen,
});

// The prompt under test. Executed once per test case; returns the raw model output.
async function runPrompt(inputs: PromptInputs): Promise<string> {
  const prompt = `
Generate a one-day meal plan for an athlete that meets their dietary restrictions.

<athlete_information>
- Height: ${inputs.height}
- Weight: ${inputs.weight}
- Goal: ${inputs.goal}
- Dietary Restrictions: ${inputs.restrictions}
</athlete_information>

Guidelines:
1. Include accurate daily caloric amount
2. Show protein, fat, and carb amounts
3. Specify when to eat each meal
4. Use only foods that fit restrictions
5. List all portion sizes in gram
6. Keep budget-friendly if mentioned

Here is an example with a sample input and an ideal output:
<sample_input>
height: 180 cm
weight: 85 kg
goal: Muscle building and strength gains with optimal protein distribution for recovery
restrictions: None
</sample_input>

<ideal_output>
# One-Day Muscle Building Meal Plan

**For: 85kg Athlete | Height: 180cm | Goal: Muscle Building & Strength**

---

## Daily Nutritional Targets

- **Calories:** 3,200 kcal
- **Protein:** 170g (2.0g per kg bodyweight)
- **Carbohydrates:** 380g (4.5g per kg bodyweight)
- **Fat:** 95g (1.1g per kg bodyweight)

---

## MEAL PLAN

### **BREAKFAST | 7:00 AM**

*Pre-workout fuel & muscle protein synthesis kickstart*

- Oatmeal (dry): 80g
- Whole eggs: 3 large (180g)
- Banana: 120g
- Almond butter: 15g
- Honey: 15g

**Macros:** 620 kcal | 22g protein | 82g carbs | 18g fat

---

### **MID-MORNING SNACK | 10:00 AM**

*Post-workout recovery window (assuming 2-hour training)*

- Greek yogurt (plain, 2%): 200g
- Granola: 40g
- Blueberries: 80g
- Whey protein powder: 30g

**Macros:** 410 kcal | 35g protein | 42g carbs | 8g fat

---

### **LUNCH | 1:00 PM**

*Substantial protein & carb repletion*

- Chicken breast (cooked): 200g
- Brown rice (cooked): 200g
- Olive oil: 10ml
- Mixed vegetables (broccoli, carrots): 150g
- Salt & pepper to taste

**Macros:** 680 kcal | 48g protein | 72g carbs | 16g fat

---

### **PRE-WORKOUT SNACK | 4:00 PM**

*Energy boost 1-2 hours before training*

- White rice cakes: 50g
- Peanut butter: 20g
- Apple: 150g

**Macros:** 380 kcal | 10g protein | 54g carbs | 13g fat

---

### **DINNER | 7:30 PM**

*Evening protein for overnight recovery*

- Lean ground beef (90/10): 200g
- Sweet potato (cooked): 250g
- Spinach (raw): 100g
- Olive oil: 8ml
- Garlic & herbs to taste

**Macros:** 680 kcal | 42g protein | 72g carbs | 20g fat

---

### **EVENING SNACK | 10:00 PM**

*Slow-digesting protein before sleep*

- Cottage cheese (2%): 200g
- Almonds: 25g
- Cinnamon: 1g

**Macros:** 280 kcal | 35g protein | 12g carbs | 10g fat

---

## DAILY TOTALS
| Macronutrient | Target | Actual | Status |
|---|---|---|---|
| **Calories** | 3,200 | 3,230 | ✓ |
| **Protein** | 170g | 192g | ✓ |
| **Carbs** | 380g | 334g | ✓ |
| **Fat** | 95g | 85g | ✓ |

---

## KEY NUTRITIONAL NOTES

✅ **Protein Distribution:** ~32-48g per meal for optimal muscle protein synthesis (MPS)

✅ **Timing:** Carbs increased around training windows for performance & recovery

✅ **Whole Foods:** 95% whole foods for micronutrient density

✅ **Budget-Friendly:** Average cost ~$12-15/day (eggs, oats, rice, chicken breast are economical)

✅ **Hydration:** Add 3-4L water daily + electrolytes during training

---

## CUSTOMIZATION OPTIONS

- Swap chicken for turkey, fish, or lean
</ideal_output>
Thiis example solution comprehensively satisfies all mandatory requirements with precise meal timing, exact portions, and detailed macronutrient tracking. The meal plan covers 6 eating occasions 
(exceeding the 4-5 requirement) with strategic timing around workouts and sleep. Protein distribution is excellent and well-optimized for muscle building. However, there are notable discrepancies 
between stated targets and actual macros—carbs and fats both underperform their targets by ~11-12%, which is a secondary criterion issue but indicates calculation or planning inconsistency. 
The format is compact and clear with helpful notes on hydration and customization. These macro mismatches prevent a perfect score despite meeting all core requirements.
    
`;
  const messages: Messages = [];
  addMessage(messages, prompt, "user");
  return chat(messages);
}

await evaluator.runEvaluation({
  runPrompt,
  datasetFile: dataPath("dataset_5.json"),
  extraCriteria: `
The output should include:
- Daily caloric total
- Macronutrient breakdown
- Meals with exact foods, portions, and timing
`,
  jsonOutputFile: outputPath("output_5.json"),
  htmlOutputFile: outputPath("output_5.html"),
});

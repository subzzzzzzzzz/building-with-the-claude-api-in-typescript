import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { generatePromptEvaluationReport, summarize, type EvaluationResult } from "../src/lib/report.js";
import { runPool } from "../src/lib/pool.js";
import { dedent, mean, parseJson, render } from "../src/lib/text.js";
import { gradeSyntax, validateJson, validateRegex } from "../src/lib/validators.js";

describe("render", () => {
  it("substitutes known placeholders and unescapes braces", () => {
    expect(render("Hi {name}, {{literal}} {unknown}", { name: "Ann" })).toBe(
      "Hi Ann, {literal} {unknown}",
    );
  });
  it("handles the nested `{{ {x} }}` form used by the grader prompt", () => {
    expect(render("{{ {x} }}", { x: "1" })).toBe("{ 1 }");
  });
  it("does not interpret `$` patterns in values", () => {
    expect(render("{x}", { x: "$& $1" })).toBe("$& $1");
  });
});

describe("dedent", () => {
  it("removes the common margin and blanks whitespace-only lines", () => {
    expect(dedent("    a\n      b\n   \n    c")).toBe("a\n  b\n\nc");
  });
});

describe("helpers", () => {
  it("mean", () => expect(mean([9, 9, 7])).toBeCloseTo(8.333, 3));
  it("parseJson trims and reports bad input", () => {
    expect(parseJson('\n [1,2]\n')).toEqual([1, 2]);
    expect(() => parseJson("nope")).toThrow(/valid JSON/);
  });
  it("runPool respects the concurrency limit", async () => {
    let active = 0;
    let peak = 0;
    const seen: number[] = [];
    await runPool(
      [1, 2, 3, 4, 5],
      2,
      async (n) => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 5));
        active--;
        return n;
      },
      (o) => {
        if (o.ok) seen.push(o.value);
      },
    );
    expect(peak).toBe(2);
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it("runPool reports failures without rejecting", async () => {
    const errors: unknown[] = [];
    await runPool(
      [1],
      1,
      async () => {
        throw new Error("boom");
      },
      (o) => {
        if (!o.ok) errors.push(o.error);
      },
    );
    expect(errors).toHaveLength(1);
  });
});

describe("validators", () => {
  it("json", () => {
    expect(validateJson(' {"a":1} ')).toBe(10);
    expect(validateJson("{a:1}")).toBe(0);
  });
  it("regex", () => {
    expect(validateRegex("^s3://[a-z0-9-]+$")).toBe(10);
    expect(validateRegex("([unclosed")).toBe(0);
  });
  it("gradeSyntax dispatches on format", () => {
    expect(gradeSyntax("{}", "json")).toBe(10);
    expect(gradeSyntax("(", "regex")).toBe(0);
  });
});

describe("report", () => {
  const results = JSON.parse(
    fs.readFileSync(path.join(import.meta.dirname, "../src/prompt-engineering/output.json"), "utf8"),
  ) as EvaluationResult[];

  it("reproduces the notebook's summary for the committed output.json", () => {
    const s = summarize(results);
    expect(s.totalTests).toBe(3);
    expect(s.avgScore).toBeCloseTo(8.33, 2);
    expect(s.passRate).toBe(100);
  });

  it("renders HTML with escaped model output", () => {
    const html = generatePromptEvaluationReport([
      {
        ...results[0]!,
        output: "<script>alert(1)</script>",
        score: 4,
      },
    ]);
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert(1)");
    expect(html).toContain("score-low");
    expect(html).toContain("Pass Rate (≥7)");
  });
});

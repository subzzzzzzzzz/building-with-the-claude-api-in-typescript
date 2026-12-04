import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { render, dedent, mapLimit } from "../src/shared/util.js";
import { strftime, strptime } from "../src/004-Tool-use-with-Claude/datetime.js";
import { addDurationToDatetime, getCurrentDatetime, runBatch } from "../src/004-Tool-use-with-Claude/tools.js";
import { TextEditorTool } from "../src/004-Tool-use-with-Claude/text-editor.js";
import { chunkByChar, chunkBySection, chunkBySentence } from "../src/005-Retrieval-Augmented-Generation/chunking.js";
import { BM25Index, VectorIndex, cosineDistance } from "../src/005-Retrieval-Augmented-Generation/indexes.js";
import { Retriever } from "../src/005-Retrieval-Augmented-Generation/retriever.js";
import { validateJson, validateRegex, validatePython } from "../src/002-Prompt-evaluation/lib.js";
import { generatePromptEvaluationReport } from "../src/003-Prompt-engineering/report.js";

describe("shared util", () => {
  it("render substitutes placeholders in one pass and unescapes braces", () => {
    expect(render("Hi {name} {{literal}} {unknown}", { name: "Bo" })).toBe("Hi Bo {literal} {unknown}");
    // a substituted value that itself looks like a placeholder must not be re-substituted
    expect(render("{a} {b}", { a: "{b}", b: "x" })).toBe("{b} x");
  });
  it("dedent strips common indentation", () => {
    expect(dedent("\n    a\n      b\n    c\n")).toBe("a\n  b\nc");
  });
  it("mapLimit preserves order and bounds concurrency", async () => {
    let active = 0, peak = 0;
    const out = await mapLimit([1, 2, 3, 4, 5, 6], 2, async (n) => {
      active++; peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return n * 2;
    });
    expect(out).toEqual([2, 4, 6, 8, 10, 12]);
    expect(peak).toBeLessThanOrEqual(2);
  });
});

describe("module 02 validators", () => {
  it("validates json / regex / python", () => {
    expect(validateJson('{"a":1}')).toBe(10);
    expect(validateJson("{oops")).toBe(0);
    expect(validateRegex("^s3://([a-z0-9-]+)/")).toBe(10);
    expect(validateRegex("([unclosed")).toBe(0);
    expect(validatePython("def f(x):\n    return x + 1")).toBe(10);
  });
});

describe("module 03 report", () => {
  it("escapes html and computes stats", () => {
    const html = generatePromptEvaluationReport([
      { output: "<script>x</script>", score: 9, reasoning: "ok", test_case: { prompt_inputs: { a: "1" }, solution_criteria: ["c1", "c2"], task_description: "t", scenario: "s" } },
    ]);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("9.0 / 10");
    expect(html).toContain("100.0%");
  });
});

describe("module 04 datetime tools", () => {
  it("strftime / strptime round trip", () => {
    const d = strptime("2025-04-03 10:30:00 PM", "%Y-%m-%d %I:%M:%S %p");
    expect(strftime(d, "%A, %B %d, %Y %I:%M:%S %p")).toBe("Thursday, April 03, 2025 10:30:00 PM");
  });
  it("adds durations, clamping month ends", () => {
    expect(addDurationToDatetime("2025-01-31", 1, "months")).toBe("Friday, February 28, 2025 12:00:00 AM");
    expect(addDurationToDatetime("2050-01-01", 177, "days")).toBe("Monday, June 27, 2050 12:00:00 AM");
    expect(addDurationToDatetime("2024-02-29", 1, "years")).toMatch(/March 01, 2025/);
    expect(() => addDurationToDatetime("2025-01-01", 1, "decades" as never)).toThrow(/Unsupported/);
  });
  it("formats current time", () => {
    expect(getCurrentDatetime("%H:%M:%S")).toMatch(/^\d\d:\d\d:\d\d$/);
  });
  it("runs batch invocations", () => {
    const out = runBatch([{ name: "get_current_datetime", arguments: '{"date_format":"%Y"}' }]);
    expect(out[0]?.tool_name).toBe("get_current_datetime");
  });
});

describe("TextEditorTool", () => {
  let dir: string, ed: TextEditorTool;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "ed-")); ed = new TextEditorTool(dir); });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("creates, views, replaces, inserts and undoes", () => {
    ed.create("a.txt", "one\ntwo\nthree\n");
    expect(ed.view("a.txt", [2, 3])).toBe("2: two\n3: three");
    ed.strReplace("a.txt", "two", "2");
    expect(readFileSync(join(dir, "a.txt"), "utf8")).toContain("2\n");
    ed.insert("a.txt", 0, "zero");
    expect(readFileSync(join(dir, "a.txt"), "utf8").startsWith("zero\n")).toBe(true);
    ed.undoEdit("a.txt");
    expect(readFileSync(join(dir, "a.txt"), "utf8").startsWith("zero")).toBe(false);
  });
  it("enforces uniqueness and the sandbox", () => {
    ed.create("b.txt", "x x");
    expect(() => ed.strReplace("b.txt", "x", "y")).toThrow(/Found 2 matches/);
    expect(() => ed.strReplace("b.txt", "q", "y")).toThrow(/No match/);
    expect(() => ed.view("../../etc/passwd")).toThrow(/outside the allowed directory/);
    expect(() => ed.create("b.txt", "again")).toThrow(/already exists/);
  });
});

describe("module 05 retrieval", () => {
  const text = "Intro text.\n## Alpha\nAlpha covers INC-2023-Q4-011 incident.\n## Beta\nBeta is about budgets and finance.";
  it("chunks", () => {
    expect(chunkBySection(text)).toHaveLength(3);
    expect(chunkByChar("abcdefghij", 4, 1)).toEqual(["abcd", "defg", "ghij"]);
    expect(chunkBySentence("A. B. C. D.", 2, 1)).toEqual(["A. B.", "B. C.", "C. D.", "D."]);
  });
  it("bm25 finds exact tokens", () => {
    const idx = new BM25Index();
    chunkBySection(text).forEach((c) => idx.addDocument({ content: c }));
    expect(idx.search("INC-2023-Q4-011", 1)[0]![0].content).toContain("Alpha");
  });
  it("vector index ranks by cosine distance", async () => {
    const idx = new VectorIndex();
    idx.addVector([1, 0], { content: "x" });
    idx.addVector([0, 1], { content: "y" });
    expect((await idx.search([0.9, 0.1], 1))[0]![0].content).toBe("x");
    expect(cosineDistance([1, 0], [1, 0])).toBeCloseTo(0);
  });
  it("retriever fuses indexes with RRF and supports reranking", async () => {
    const embed = (async (t: string | string[]) => {
      const f = (s: string) => [s.includes("budgets") ? 1 : 0, s.includes("INC") ? 1 : 0];
      return Array.isArray(t) ? t.map(f) : f(t);
    }) as never;
    const mk = (rerank?: (docs: { id?: string }[]) => Promise<string[]>) =>
      new Retriever([new BM25Index(), new VectorIndex("cosine", embed)], rerank as never);

    const r = mk();
    await r.addDocuments(chunkBySection(text).map((content) => ({ content })));
    const res = await r.search("budgets finance", 2);
    expect(res[0]![0].content).toContain("Beta");

    const reranked = mk(async (docs) => [...docs].reverse().map((d) => d.id!));
    await reranked.addDocuments(chunkBySection(text).map((content) => ({ content })));
    const rr = await reranked.search("budgets finance", 2);
    expect(rr.at(-1)![0].content).toContain("Beta");
  });
});

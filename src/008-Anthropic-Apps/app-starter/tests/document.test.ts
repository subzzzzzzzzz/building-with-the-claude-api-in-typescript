import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { binaryDocumentToMarkdown, documentPathToMarkdown } from "../tools/document.js";

const FIXTURES = join(import.meta.dirname, "fixtures");
const DOCX = join(FIXTURES, "mcp_docs.docx");
const PDF = join(FIXTURES, "mcp_docs.pdf");

describe("binaryDocumentToMarkdown", () => {
  it("converts DOCX to markdown", async () => {
    const result = await binaryDocumentToMarkdown(readFileSync(DOCX), "docx");
    expect(result.length).toBeGreaterThan(0);
    expect(result).toMatch(/[#\-*]/);
  });

  it("converts PDF to text", async () => {
    const result = await binaryDocumentToMarkdown(readFileSync(PDF), "pdf");
    expect(result.length).toBeGreaterThan(0);
  });

  it("rejects unknown types", async () => {
    await expect(binaryDocumentToMarkdown(new Uint8Array(), "txt")).rejects.toThrow(/Unsupported/);
  });
});

describe("documentPathToMarkdown", () => {
  it.each([
    ["docx", DOCX],
    ["pdf", PDF],
  ])("infers type from %s path and matches binary conversion", async (ext, path) => {
    const result = await documentPathToMarkdown(path);
    expect(result.length).toBeGreaterThan(0);
    expect(result).toBe(await binaryDocumentToMarkdown(readFileSync(path), ext));
  });

  it("raises for nonexistent path", async () => {
    await expect(documentPathToMarkdown("/nonexistent/path/file.docx")).rejects.toThrow(/No file found/);
  });

  it("raises for unsupported extension", async () => {
    const dir = mkdtempSync(join(tmpdir(), "docs-"));
    const file = join(dir, "file.txt");
    writeFileSync(file, "hello");
    try {
      await expect(documentPathToMarkdown(file)).rejects.toThrow(/Unsupported file type/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it("raises for empty path", async () => {
    await expect(documentPathToMarkdown("")).rejects.toThrow(/must not be empty/);
  });

  it("raises for directory path", async () => {
    await expect(documentPathToMarkdown(FIXTURES)).rejects.toThrow(/directory/);
  });
});

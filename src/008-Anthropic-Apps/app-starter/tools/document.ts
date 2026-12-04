import { existsSync, readFileSync, statSync } from "node:fs";
import { extname } from "node:path";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import TurndownService from "turndown";
import { z } from "zod";

/** Converts binary document data to markdown-formatted text. `fileType` is "docx" or "pdf". */
export async function binaryDocumentToMarkdown(data: Uint8Array, fileType: string): Promise<string> {
  switch (fileType.replace(/^\./, "").toLowerCase()) {
    case "docx": {
      // docx -> HTML (mammoth) -> markdown (turndown): the same two-step route MarkItDown takes.
      const { value: html } = await mammoth.convertToHtml({ buffer: Buffer.from(data) });
      return new TurndownService({ headingStyle: "atx", bulletListMarker: "-" }).turndown(html);
    }
    case "pdf": {
      const parser = new PDFParse({ data });
      try {
        return (await parser.getText()).text;
      } finally {
        await parser.destroy();
      }
    }
    default:
      throw new Error(`Unsupported file type '${fileType}'. Supported types: docx, pdf`);
  }
}

export const SUPPORTED_EXTENSIONS = new Set([".docx", ".pdf"]);

export const documentPathToMarkdownTool = {
  name: "document_path_to_markdown",
  description: `Convert a PDF or DOCX file on disk to markdown-formatted text.

Reads the file at the given path, infers the document type from its extension, and returns the contents as a markdown string.

When to use:
- When you have a local file path to a PDF or DOCX document
- When you need to extract readable text from a document for further processing

When NOT to use:
- When you already have the file bytes in memory (use binaryDocumentToMarkdown)
- For file types other than PDF or DOCX

Examples:
document_path_to_markdown("/tmp/report.pdf") -> "# Report\\n\\nSome content..."
document_path_to_markdown("/tmp/notes.docx") -> "# Notes\\n\\n- Item one"`,
  inputSchema: {
    path: z.string().describe("Absolute or relative path to a PDF or DOCX file"),
  },
};

export async function documentPathToMarkdown(path: string): Promise<string> {
  if (!path) throw new Error("Path must not be empty.");
  if (!existsSync(path)) throw new Error(`No file found at: ${path}`);
  if (statSync(path).isDirectory()) throw new Error(`Path is a directory, not a file: ${path}`);

  const extension = extname(path).toLowerCase();
  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    throw new Error(`Unsupported file type '${extension}'. Supported types: ${[...SUPPORTED_EXTENSIONS].join(", ")}`);
  }
  return binaryDocumentToMarkdown(readFileSync(path), extension.slice(1));
}

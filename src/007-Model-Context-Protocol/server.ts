// MCP server exposing a tiny in-memory document store: 2 tools, 2 resources, 1 prompt.
// stdout is the protocol channel (stdio transport) — never console.log here; use console.error.
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "DocumentMCP", version: "1.0.0" });

const docs: Record<string, string> = {
  "deposition.md": "This deposition covers the testimony of Angela Smith, P.E.",
  "report.pdf": "The report details the state of a 20m condenser tower.",
  "financials.docx": "These financials outline the project's budget and expenditures.",
  "outlook.pdf": "This document presents the projected future performance of the system.",
  "plan.md": "The plan outlines the steps for the project's implementation.",
  "spec.txt": "These specifications define the technical requirements for the equipment.",
};

const notFound = (id: string) => new Error(`Document with ID '${id}' not found.`);

// ---- Tools: Claude decides when to call these ------------------------------------------------

server.registerTool(
  "read_doc_contents",
  {
    description: "Reads the contents of a document and return it as a string.",
    inputSchema: { doc_id: z.string().describe("The ID of the document to read.") },
  },
  async ({ doc_id }) => {
    const doc = docs[doc_id];
    if (doc === undefined) throw notFound(doc_id);
    return { content: [{ type: "text", text: doc }] };
  },
);

server.registerTool(
  "edit_document",
  {
    description: "Edit a document by replacing a string in the documents content with a new string",
    inputSchema: {
      doc_id: z.string().describe("Id of the document that will be edited"),
      old_str: z.string().describe("The text to replace. Must match exactly, including whitespace"),
      new_str: z.string().describe("The new text to insert in place of the old text"),
    },
  },
  async ({ doc_id, old_str, new_str }) => {
    if (docs[doc_id] === undefined) throw notFound(doc_id);
    docs[doc_id] = docs[doc_id].replaceAll(old_str, new_str);
    return { content: [{ type: "text", text: "null" }] };
  },
);

// ---- Resources: the app decides when to read these -------------------------------------------

// Direct resource: static URI
server.registerResource(
  "list_docs",
  "docs://documents",
  { mimeType: "application/json" },
  async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(Object.keys(docs)) }],
  }),
);

// Templated resource: URI with parameters
server.registerResource(
  "fetch_doc",
  new ResourceTemplate("docs://documents/{doc_id}", { list: undefined }),
  { mimeType: "text/plain" },
  async (uri, { doc_id }) => {
    const id = String(doc_id);
    const doc = docs[id];
    if (doc === undefined) throw notFound(id);
    return { contents: [{ uri: uri.href, mimeType: "text/plain", text: doc }] };
  },
);

// ---- Prompts: the user triggers these (e.g. /format report.pdf) ------------------------------

server.registerPrompt(
  "format",
  {
    description: "Rewrites the contents of the document in Markdown format.",
    argsSchema: { doc_id: z.string().describe("The ID of the document to format.") },
  },
  ({ doc_id }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `
    Your goal is to reformat a document to be written with markdown syntax.

    The id of the document you need to reformat is:
    <document_id>
    ${doc_id}
    </document_id>

    Add in headers, bullet points, tables, etc as necessary. Feel free to add in extra text, but don't change the meaning of the report.
    Use the 'edit_document' tool to edit the document. After the document has been edited, respond with the final version of the doc. Don't explain your changes.
    `,
        },
      },
    ],
  }),
);

// TODO (from the course): add a "summarize" prompt.

await server.connect(new StdioServerTransport());

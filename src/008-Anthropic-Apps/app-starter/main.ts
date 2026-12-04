// MCP server entry point: registers the tools. Run with:  npx tsx src/008-Anthropic-Apps/app-starter/main.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { add, addTool } from "./tools/math.js";
import { documentPathToMarkdown, documentPathToMarkdownTool } from "./tools/document.js";

const mcp = new McpServer({ name: "docs", version: "0.1.0" });

mcp.registerTool(addTool.name, { description: addTool.description, inputSchema: addTool.inputSchema }, async ({ a, b }) => ({
  content: [{ type: "text", text: String(add(a, b)) }],
}));

mcp.registerTool(
  documentPathToMarkdownTool.name,
  { description: documentPathToMarkdownTool.description, inputSchema: documentPathToMarkdownTool.inputSchema },
  async ({ path }) => ({ content: [{ type: "text", text: await documentPathToMarkdown(path) }] }),
);

await mcp.connect(new StdioServerTransport());

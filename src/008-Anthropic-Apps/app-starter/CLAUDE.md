# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# From ts/
npm install
npx tsx src/008-Anthropic-Apps/app-starter/main.ts   # run the MCP server (stdio)
npm test                              # run all tests
npx vitest run src/008-Anthropic-Apps                # run only this module's tests
npm run typecheck
```

## Architecture

This is a **TypeScript MCP (Model Context Protocol) server** built with `@modelcontextprotocol/sdk`. It exposes document-processing tools to AI assistants via the MCP protocol.

- `main.ts` — Entry point. Creates the `McpServer` and registers tools with `registerTool`.
- `tools/` — Tool implementations. Functions here are plain TypeScript; they are not MCP-aware.
- `tools/document.ts` — Converts DOCX (mammoth + turndown) and PDF (pdf-parse) to markdown/text.
- `tools/math.ts` — Reference tool showing the expected tool definition pattern.
- `tests/` — vitest tests. Fixtures (sample `.docx` and `.pdf`) live in `tests/fixtures/`.

## Defining MCP Tools

Export a plain function plus a definition object with a zod `inputSchema` whose fields carry `.describe(...)`, then register it in `main.ts`. See `tools/math.ts` for a complete reference.

## Code Style

- Always apply appropriate types to function arguments.

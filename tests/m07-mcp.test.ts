import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { join } from "node:path";
import { MCPClient } from "../src/007-Model-Context-Protocol/mcp-client.js";

const serverPath = join(import.meta.dirname, "../src/007-Model-Context-Protocol/server.ts");
const client = new MCPClient(process.execPath, ["--import", "tsx", serverPath]);

beforeAll(() => client.connect(), 30_000);
afterAll(() => client.cleanup());

describe("document MCP server", () => {
  it("lists tools", async () => {
    const names = (await client.listTools()).map((t) => t.name).sort();
    expect(names).toEqual(["edit_document", "read_doc_contents"]);
  });

  it("reads a doc via tool and resources", async () => {
    const res = await client.callTool("read_doc_contents", { doc_id: "plan.md" });
    expect(res.isError).toBeFalsy();
    expect(await client.readResource<string[]>("docs://documents")).toContain("plan.md");
    expect(await client.readResource<string>("docs://documents/spec.txt")).toMatch(/technical requirements/);
  });

  it("edits a doc", async () => {
    await client.callTool("edit_document", { doc_id: "plan.md", old_str: "implementation", new_str: "rollout" });
    expect(await client.readResource<string>("docs://documents/plan.md")).toMatch(/rollout/);
  });

  it("reports errors for unknown docs", async () => {
    const res = await client.callTool("read_doc_contents", { doc_id: "nope.md" });
    expect(res.isError).toBe(true);
  });

  it("serves the format prompt", async () => {
    expect((await client.listPrompts()).map((p) => p.name)).toContain("format");
    const msgs = await client.getPrompt("format", { doc_id: "report.pdf" });
    expect(JSON.stringify(msgs)).toContain("report.pdf");
  });
});

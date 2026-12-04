// Tool discovery + execution across multiple MCP clients.
import type { Message, Tool as AnthropicTool, ToolResultBlockParam, ToolUseBlock } from "@anthropic-ai/sdk/resources/messages";
import type { MCPClient } from "../mcp-client.js";

export class ToolManager {
  /** Collect tools from every client in Anthropic's tool format. */
  static async getAllTools(clients: Record<string, MCPClient>): Promise<AnthropicTool[]> {
    const tools: AnthropicTool[] = [];
    for (const client of Object.values(clients)) {
      for (const t of await client.listTools()) {
        tools.push({ name: t.name, description: t.description ?? "", input_schema: t.inputSchema as AnthropicTool["input_schema"] });
      }
    }
    return tools;
  }

  private static async findClientWithTool(clients: MCPClient[], toolName: string): Promise<MCPClient | undefined> {
    for (const client of clients) {
      if ((await client.listTools()).some((t) => t.name === toolName)) return client;
    }
    return undefined;
  }

  private static resultPart(toolUseId: string, text: string, status: "success" | "error"): ToolResultBlockParam {
    return { type: "tool_result", tool_use_id: toolUseId, content: text, is_error: status === "error" };
  }

  static async executeToolRequests(clients: Record<string, MCPClient>, message: Message): Promise<ToolResultBlockParam[]> {
    const requests = message.content.filter((b): b is ToolUseBlock => b.type === "tool_use");
    const results: ToolResultBlockParam[] = [];

    for (const req of requests) {
      const client = await this.findClientWithTool(Object.values(clients), req.name);
      if (!client) {
        results.push(this.resultPart(req.id, "Could not find that tool", "error"));
        continue;
      }
      try {
        const output = await client.callTool(req.name, req.input as Record<string, unknown>);
        const texts = (output.content as { type: string; text?: string }[])
          .filter((c) => c.type === "text")
          .map((c) => c.text ?? "");
        results.push(this.resultPart(req.id, JSON.stringify(texts), output.isError ? "error" : "success"));
      } catch (e) {
        const error = `Error executing tool '${req.name}': ${(e as Error).message}`;
        console.log(error);
        results.push(this.resultPart(req.id, JSON.stringify({ error }), "error"));
      }
    }
    return results;
  }
}

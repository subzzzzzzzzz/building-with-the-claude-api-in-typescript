import type { MessageParam } from "@anthropic-ai/sdk/resources/messages";
import type { MCPClient } from "../mcp-client.js";
import type { Claude } from "./claude.js";
import { ToolManager } from "./tools.js";

export class Chat {
  messages: MessageParam[] = [];

  constructor(
    protected claude: Claude,
    protected clients: Record<string, MCPClient>,
  ) {}

  protected async processQuery(query: string): Promise<void> {
    this.messages.push({ role: "user", content: query });
  }

  /** Agentic loop: call Claude, run any requested MCP tools, repeat until it answers in plain text. */
  async run(query: string): Promise<string> {
    await this.processQuery(query);

    while (true) {
      const response = await this.claude.chat({
        messages: this.messages,
        tools: await ToolManager.getAllTools(this.clients),
      });
      this.claude.addAssistantMessage(this.messages, response);

      if (response.stop_reason !== "tool_use") return this.claude.textFromMessage(response);

      console.log(this.claude.textFromMessage(response));
      const toolResults = await ToolManager.executeToolRequests(this.clients, response);
      this.claude.addUserMessage(this.messages, toolResults);
    }
  }
}

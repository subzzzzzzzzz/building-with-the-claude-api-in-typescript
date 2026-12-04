// Thin wrapper around the MCP SDK's Client + stdio transport.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { CallToolResult, Prompt, PromptMessage, Tool } from "@modelcontextprotocol/sdk/types.js";

export class MCPClient {
  private client?: Client;
  private transport?: StdioClientTransport;

  constructor(
    private command: string,
    private args: string[],
    private env?: Record<string, string>,
  ) {}

  async connect() {
    this.transport = new StdioClientTransport({
      command: this.command,
      args: this.args,
      ...(this.env ? { env: { ...(process.env as Record<string, string>), ...this.env } } : {}),
    });
    this.client = new Client({ name: "mcp-client", version: "1.0.0" });
    await this.client.connect(this.transport);
  }

  private session(): Client {
    if (!this.client) throw new Error("Client session not initialized. Call connect() first.");
    return this.client;
  }

  async listTools(): Promise<Tool[]> {
    return (await this.session().listTools()).tools;
  }

  async callTool(toolName: string, toolInput: Record<string, unknown>): Promise<CallToolResult> {
    return (await this.session().callTool({ name: toolName, arguments: toolInput })) as CallToolResult;
  }

  async listPrompts(): Promise<Prompt[]> {
    return (await this.session().listPrompts()).prompts;
  }

  async getPrompt(promptName: string, args: Record<string, string>): Promise<PromptMessage[]> {
    return (await this.session().getPrompt({ name: promptName, arguments: args })).messages;
  }

  /** Reads a resource; JSON resources are parsed, text resources returned as strings. */
  async readResource<T = unknown>(uri: string): Promise<T | undefined> {
    const result = await this.session().readResource({ uri });
    const resource = result.contents[0];
    if (resource && "text" in resource) {
      return (resource.mimeType === "application/json" ? JSON.parse(resource.text as string) : resource.text) as T;
    }
    return undefined;
  }

  async cleanup() {
    await this.client?.close();
    this.client = undefined;
  }
}

/** Runs `fn` with all clients connected and guarantees cleanup (replaces Python's AsyncExitStack). */
export async function withClients<T>(clients: MCPClient[], fn: () => Promise<T>): Promise<T> {
  try {
    for (const c of clients) await c.connect();
    return await fn();
  } finally {
    await Promise.allSettled(clients.map((c) => c.cleanup()));
  }
}

// Chat with "@doc" mentions (resources) and "/command doc" prompts (MCP prompts).
import type { MessageParam } from "@anthropic-ai/sdk/resources/messages";
import type { Prompt, PromptMessage } from "@modelcontextprotocol/sdk/types.js";
import type { MCPClient } from "../mcp-client.js";
import { Chat } from "./chat.js";
import type { Claude } from "./claude.js";

export class CliChat extends Chat {
  constructor(
    private docClient: MCPClient,
    clients: Record<string, MCPClient>,
    claude: Claude,
  ) {
    super(claude, clients);
  }

  listPrompts(): Promise<Prompt[]> {
    return this.docClient.listPrompts();
  }

  async listDocIds(): Promise<string[]> {
    return (await this.docClient.readResource<string[]>("docs://documents")) ?? [];
  }

  async getDocContent(docId: string): Promise<string> {
    return (await this.docClient.readResource<string>(`docs://documents/${docId}`)) ?? "";
  }

  /** Inline the content of any @mentioned documents. */
  private async extractResources(query: string): Promise<string> {
    const mentions = query.split(/\s+/).filter((w) => w.startsWith("@")).map((w) => w.slice(1));
    const docIds = await this.listDocIds();

    let out = "";
    for (const id of docIds) {
      if (mentions.includes(id)) out += `\n<document id="${id}">\n${await this.getDocContent(id)}\n</document>\n`;
    }
    return out;
  }

  private async processCommand(query: string): Promise<boolean> {
    if (!query.startsWith("/")) return false;
    const words = query.split(/\s+/);
    const command = words[0]!.replace("/", "");
    const messages = await this.docClient.getPrompt(command, { doc_id: words[1] ?? "" });
    this.messages.push(...convertPromptMessages(messages));
    return true;
  }

  protected override async processQuery(query: string): Promise<void> {
    if (await this.processCommand(query)) return;

    const addedResources = await this.extractResources(query);
    const prompt = `
        The user has a question:
        <query>
        ${query}
        </query>

        The following context may be useful in answering their question:
        <context>
        ${addedResources}
        </context>

        Note the user's query might contain references to documents like "@report.docx". The "@" is only
        included as a way of mentioning the doc. The actual name of the document would be "report.docx".
        If the document content is included in this prompt, you don't need to use an additional tool to read the document.
        Answer the user's question directly and concisely. Start with the exact information they need.
        Don't refer to or mention the provided context in any way - just use it to inform your answer.
        `;
    this.messages.push({ role: "user", content: prompt });
  }
}

export function convertPromptMessage(pm: PromptMessage): MessageParam {
  const role = pm.role === "user" ? "user" : "assistant";
  const content = pm.content as { type: string; text?: string } | { type: string; text?: string }[];

  if (Array.isArray(content)) {
    const blocks = content.filter((c) => c.type === "text").map((c) => ({ type: "text" as const, text: c.text ?? "" }));
    if (blocks.length) return { role, content: blocks };
  } else if (content?.type === "text") {
    return { role, content: content.text ?? "" };
  }
  return { role, content: "" };
}

export const convertPromptMessages = (pms: PromptMessage[]): MessageParam[] => pms.map(convertPromptMessage);

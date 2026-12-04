import Anthropic from "@anthropic-ai/sdk";
import type { Message, MessageCreateParamsNonStreaming, MessageParam, ToolUnion } from "@anthropic-ai/sdk/resources/messages";
import { textOf } from "../../shared/chat.js";

export class Claude {
  private client = new Anthropic();
  constructor(private model: string) {}

  addUserMessage(messages: MessageParam[], message: Message | MessageParam["content"]) {
    messages.push({ role: "user", content: isMessage(message) ? message.content : message });
  }

  addAssistantMessage(messages: MessageParam[], message: Message | MessageParam["content"]) {
    messages.push({ role: "assistant", content: isMessage(message) ? message.content : message });
  }

  textFromMessage(message: Message): string {
    return message.content.filter((b) => b.type === "text").map((b) => b.text).join("\n") || textOf(message);
  }

  chat(opts: {
    messages: MessageParam[];
    system?: string;
    temperature?: number;
    stopSequences?: string[];
    tools?: ToolUnion[];
    thinking?: boolean;
    thinkingBudget?: number;
  }): Promise<Message> {
    const params: MessageCreateParamsNonStreaming = {
      model: this.model,
      max_tokens: 8000,
      messages: opts.messages,
      temperature: opts.temperature ?? 1.0,
      ...(opts.stopSequences?.length ? { stop_sequences: opts.stopSequences } : {}),
      ...(opts.thinking ? { thinking: { type: "enabled", budget_tokens: opts.thinkingBudget ?? 1024 } } : {}),
      ...(opts.tools?.length ? { tools: opts.tools } : {}),
      ...(opts.system ? { system: opts.system } : {}),
    };
    return this.client.messages.create(params);
  }
}

const isMessage = (m: unknown): m is Message => typeof m === "object" && m !== null && !Array.isArray(m) && (m as Message).type === "message";

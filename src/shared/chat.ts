import type { MessageParam, Message, ContentBlock, TextBlock, ToolUnion, ToolChoice } from "@anthropic-ai/sdk/resources/messages";
import { client, SONNET } from "./client.js";

export type Messages = MessageParam[];

export function addUserMessage(messages: Messages, content: MessageParam["content"]) {
  messages.push({ role: "user", content });
}

export function addAssistantMessage(messages: Messages, content: MessageParam["content"]) {
  messages.push({ role: "assistant", content });
}

export function addMessage(messages: Messages, content: MessageParam["content"], role: "user" | "assistant" = "user") {
  messages.push({ role, content });
}

/** Concatenate the text of every text block in a message. */
export function textOf(message: { content: ContentBlock[] }): string {
  return message.content
    .filter((b): b is TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

export interface ChatOptions {
  model?: string;
  system?: string;
  temperature?: number;
  stopSequences?: string[];
  maxTokens?: number;
  tools?: ToolUnion[];
  toolChoice?: ToolChoice;
}

/** Single request/response helper used by most notebooks. Returns the first text block. */
export async function chat(messages: Messages, opts: ChatOptions = {}): Promise<string> {
  const message = await chatMessage(messages, opts);
  const first = message.content[0];
  return first && first.type === "text" ? first.text : "";
}

export function chatMessage(messages: Messages, opts: ChatOptions = {}): Promise<Message> {
  return client.messages.create({
    model: opts.model ?? SONNET,
    max_tokens: opts.maxTokens ?? 1000,
    messages,
    temperature: opts.temperature ?? 1.0,
    ...(opts.system ? { system: opts.system } : {}),
    ...(opts.stopSequences?.length ? { stop_sequences: opts.stopSequences } : {}),
    ...(opts.tools?.length ? { tools: opts.tools } : {}),
    ...(opts.toolChoice ? { tool_choice: opts.toolChoice } : {}),
  });
}

/** Prefill the assistant turn with ```json and stop at the closing fence, then parse. */
export async function chatJson<T = unknown>(messages: Messages, opts: ChatOptions = {}): Promise<T> {
  const msgs: Messages = [...messages, { role: "assistant", content: "```json" }];
  const text = await chat(msgs, { ...opts, stopSequences: ["```"] });
  return JSON.parse(text.trim()) as T;
}

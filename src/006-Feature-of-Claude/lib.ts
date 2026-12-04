import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { Message, MessageCreateParamsNonStreaming, ToolUnion } from "@anthropic-ai/sdk/resources/messages";
import { client, SONNET_45, type Messages } from "../shared/index.js";

const here = dirname(fileURLToPath(import.meta.url));
export const dataPath = (...p: string[]) => join(here, "data", ...p);
export const readData = (file: string) => readFileSync(dataPath(file), "utf8");

export interface ChatOpts {
  system?: string | MessageCreateParamsNonStreaming["system"];
  temperature?: number;
  tools?: ToolUnion[];
  thinking?: boolean;
  thinkingBudget?: number;
  maxTokens?: number;
}

/** chat() as used across module 006: returns the full Message so we can inspect thinking/citation blocks. */
export function chat(messages: Messages, o: ChatOpts = {}): Promise<Message> {
  return client.messages.create({
    model: SONNET_45,
    max_tokens: o.maxTokens ?? 4000,
    messages,
    temperature: o.temperature ?? 1.0,
    ...(o.thinking ? { thinking: { type: "enabled" as const, budget_tokens: o.thinkingBudget ?? 1024 } } : {}),
    ...(o.tools ? { tools: o.tools } : {}),
    ...(o.system ? { system: o.system } : {}),
  });
}

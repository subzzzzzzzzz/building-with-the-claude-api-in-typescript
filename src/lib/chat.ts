import "./env.js";
import Anthropic from "@anthropic-ai/sdk";

export type Message = Anthropic.MessageParam;

/** Model used by the "Accessing Claude with the API" notebooks. */
export const SONNET = "claude-sonnet-4-5-20250929";
/** Model used by the evaluation / prompt-engineering notebooks. */
export const HAIKU = "claude-haiku-4-5";

let _client: Anthropic | undefined;

/** Lazily-created shared client (reads ANTHROPIC_API_KEY from the environment). */
export function getClient(): Anthropic {
  _client ??= new Anthropic();
  return _client;
}

export function addUserMessage(messages: Message[], text: string): void {
  messages.push({ role: "user", content: text });
}

export function addAssistantMessage(messages: Message[], text: string): void {
  messages.push({ role: "assistant", content: text });
}

export interface ChatOptions {
  system?: string;
  temperature?: number;
  stopSequences?: string[];
}

export type ChatFn = (messages: Message[], options?: ChatOptions) => Promise<string>;

/**
 * Build a `chat` function bound to a model. Mirrors the notebooks' `chat()`:
 * max_tokens=1000, optional system / temperature / stop_sequences, and returns
 * the text of the first text block.
 */
export function makeChat(model: string): ChatFn {
  return async (messages, { system, temperature, stopSequences } = {}) => {
    const message = await getClient().messages.create({
      model,
      max_tokens: 1000,
      messages,
      ...(system ? { system } : {}),
      ...(temperature !== undefined ? { temperature } : {}),
      ...(stopSequences?.length ? { stop_sequences: stopSequences } : {}),
    });

    const block = message.content.find((b) => b.type === "text");
    if (!block || block.type !== "text") {
      throw new Error(`No text block in response (stop_reason=${message.stop_reason})`);
    }
    return block.text;
  };
}

export const chatSonnet: ChatFn = makeChat(SONNET);
export const chatHaiku: ChatFn = makeChat(HAIKU);

const FENCE = "```";

/**
 * Prefill + stop-sequence technique: seed the assistant turn with an opening
 * code fence and stop at the closing fence, so the reply is just the content.
 */
export async function chatFenced(
  chat: ChatFn,
  messages: Message[],
  lang: string,
  options: Omit<ChatOptions, "stopSequences"> = {},
): Promise<string> {
  const withPrefill = [...messages];
  addAssistantMessage(withPrefill, `${FENCE}${lang}`);
  return chat(withPrefill, { ...options, stopSequences: [FENCE] });
}

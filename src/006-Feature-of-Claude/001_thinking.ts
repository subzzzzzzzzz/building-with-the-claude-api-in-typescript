// Extended thinking: Claude "reasons on scratch paper" before answering. You get `thinking` blocks
// (with a signature) followed by the normal text answer. budget_tokens must be >= 1024 and < max_tokens.
import { addMessage } from "../shared/index.js";
import { chat } from "./lib.js";

// Magic string that makes Claude return a *redacted_thinking* block (for testing your handling of it)
const thinkingTestStr =
  "ANTHROPIC_MAGIC_STRING_TRIGGER_REDACTED_THINKING_46C9A13E193C177646C7398A98432ECCCE4C1253D5E2D82641AC0E52CC2876CB";

const useRedacted = process.argv.includes("--redacted");
const messages: Parameters<typeof chat>[0] = [];
addMessage(messages, useRedacted ? thinkingTestStr : "Write a one paragraph guide to recursion.", "user");

const response = await chat(messages, { thinking: true });
console.log(JSON.stringify(response.content, null, 2));

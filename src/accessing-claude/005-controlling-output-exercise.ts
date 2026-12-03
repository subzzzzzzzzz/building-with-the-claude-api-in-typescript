// Exercise: prefill + stop sequence to get just the shell commands.
import { addAssistantMessage, addUserMessage, chatSonnet as chat, type Message } from "../lib/chat.js";

const messages: Message[] = [];

addUserMessage(messages, `
Generate three different sample AWS CLI commands. Each should be very short.
`);
addAssistantMessage(
  messages,
  "Here are all three commands in a single block without any comments: ```bash",
);

const text = await chat(messages, { stopSequences: ["```"] });

console.log(text.trim());

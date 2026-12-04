// Exercise: an interactive chatbot built on the messages API. Ctrl+C / Ctrl+D to quit.
import { createInterface } from "node:readline/promises";
import { addMessage, chat, type Messages } from "../shared/index.js";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const messages: Messages = [];

try {
  while (true) {
    const userInput = await rl.question("> ");
    addMessage(messages, userInput, "user");
    const answer = await chat(messages);
    addMessage(messages, answer, "assistant");
    console.log("---\n" + answer + "\n---");
  }
} catch {
  // input closed
} finally {
  rl.close();
}

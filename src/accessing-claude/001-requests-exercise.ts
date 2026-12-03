// Interactive chat loop that keeps conversation history. Type "exit" (or Ctrl+C) to quit.
import readline from "node:readline/promises";
import { addAssistantMessage, addUserMessage, chatSonnet as chat, type Message } from "../lib/chat.js";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const messages: Message[] = [];

try {
  while (true) {
    const userInput = (await rl.question("> ")).trim();
    if (userInput === "") continue; // the API rejects empty messages
    if (userInput.toLowerCase() === "exit") break;

    addUserMessage(messages, userInput);
    const response = await chat(messages);
    addAssistantMessage(messages, response);

    console.log(response);
  }
} finally {
  rl.close();
}

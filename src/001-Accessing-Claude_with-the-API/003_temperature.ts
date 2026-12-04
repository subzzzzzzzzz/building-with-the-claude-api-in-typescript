// Temperature controls randomness: low (~0.2) is focused/deterministic, high (~0.8+) is diverse/creative.
import { addMessage, chat, type Messages } from "../shared/index.js";

for (const temperature of [0.0, 1.0]) {
  const messages: Messages = [];
  addMessage(messages, "Generate a one sentence movie idea", "user");
  console.log(`temperature=${temperature}:`, await chat(messages, { temperature }));
}

// A conversation loop that runs until Claude stops requesting tools.
import { addMessage, type Messages } from "../shared/index.js";
import { getCurrentDatetime, getCurrentDatetimeSchema, runConversation, type ToolRunner } from "./tools.js";

const run: ToolRunner = (name, input) => {
  if (name === "get_current_datetime") return getCurrentDatetime(input.date_format);
  throw new Error(`Unknown tool: ${name}`);
};

const messages: Messages = [];
addMessage(messages, "What is the current time in HH:MM format? Also, what is the current time in SS format?", "user");

await runConversation(messages, [getCurrentDatetimeSchema], run);

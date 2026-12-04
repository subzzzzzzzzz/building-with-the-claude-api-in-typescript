// Claude *can* emit several tool_use blocks per turn, but often doesn't. A "batch tool" nudges it
// to group independent calls into one invocation.
import { addMessage, type Messages } from "../shared/index.js";
import {
  addDurationToDatetimeSchema,
  batchToolSchema,
  getCurrentDatetimeSchema,
  runConversation,
  setReminderSchema,
} from "./tools.js";

const messages: Messages = [];
addMessage(
  messages,
  `Set two remainders for Feb 14, 2026 at 8AM:
        * Wish my wife happy valentine's day
        * Meeting with project team
    `,
  "user",
);

await runConversation(messages, [
  getCurrentDatetimeSchema,
  addDurationToDatetimeSchema,
  setReminderSchema,
  batchToolSchema,
]);

// Add more tools by extending the schemas list and the dispatcher.
import { addMessage, type Messages } from "../shared/index.js";
import {
  addDurationToDatetimeSchema,
  getCurrentDatetimeSchema,
  runConversation,
  setReminderSchema,
} from "./tools.js";

const messages: Messages = [];
addMessage(messages, "Set a reminder for my doctors appointment. Its 177 days after Jan 1st, 2050.", "user");

await runConversation(messages, [getCurrentDatetimeSchema, addDurationToDatetimeSchema, setReminderSchema]);

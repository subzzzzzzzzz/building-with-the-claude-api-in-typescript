// Tool schemas: JSON schema "documentation" Claude reads to know when/how to call each tool.
import { addDurationToDatetimeSchema, getCurrentDatetimeSchema, setReminderSchema } from "./tools.js";

console.log(JSON.stringify([getCurrentDatetimeSchema, addDurationToDatetimeSchema, setReminderSchema], null, 2));

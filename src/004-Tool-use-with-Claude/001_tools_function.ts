// Tool functions: plain functions Claude can ask us to call to get real-time info or take actions.
import { getCurrentDatetime, addDurationToDatetime, setReminder } from "./tools.js";

console.log(getCurrentDatetime("%Y-%m-%d"));
console.log(addDurationToDatetime("2025-01-31", 1, "months"));
setReminder("Take medication", "2025-04-03T10:30:00");

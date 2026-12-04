// Tools shared by the module-004 scripts: functions + JSON schemas + a dispatcher.
import type { Tool, ToolUseBlock, ToolResultBlockParam, Message, ToolUnion } from "@anthropic-ai/sdk/resources/messages";
import { addMessage, chatMessage, textOf, type Messages } from "../shared/index.js";
import { strftime, strptime } from "./datetime.js";

// ---- functions ------------------------------------------------------------------------------

export function getCurrentDatetime(dateFormat = "%Y-%m-%d %H:%M:%S"): string {
  if (!dateFormat) throw new Error("Date format must be provided");
  return strftime(new Date(), dateFormat);
}

export type Unit = "seconds" | "minutes" | "hours" | "days" | "weeks" | "months" | "years";

export function addDurationToDatetime(
  datetimeStr: string,
  duration = 0,
  unit: Unit = "days",
  inputFormat = "%Y-%m-%d",
): string {
  const date = strptime(datetimeStr, inputFormat);
  const addMs = (ms: number) => new Date(date.getTime() + ms);
  let out: Date;
  switch (unit) {
    case "seconds": out = addMs(duration * 1000); break;
    case "minutes": out = addMs(duration * 60_000); break;
    case "hours": out = addMs(duration * 3_600_000); break;
    case "days": out = new Date(date.getFullYear(), date.getMonth(), date.getDate() + duration, date.getHours(), date.getMinutes(), date.getSeconds()); break;
    case "weeks": out = new Date(date.getFullYear(), date.getMonth(), date.getDate() + duration * 7, date.getHours(), date.getMinutes(), date.getSeconds()); break;
    case "months": {
      const total = date.getMonth() + duration;
      const year = date.getFullYear() + Math.floor(total / 12);
      const month = ((total % 12) + 12) % 12;
      const lastDay = new Date(year, month + 1, 0).getDate(); // clamp e.g. Jan 31 + 1 month
      out = new Date(year, month, Math.min(date.getDate(), lastDay), date.getHours(), date.getMinutes(), date.getSeconds());
      break;
    }
    case "years": out = new Date(date.getFullYear() + duration, date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()); break;
    default: throw new Error(`Unsupported time unit: ${unit}`);
  }
  return strftime(out, "%A, %B %d, %Y %I:%M:%S %p");
}

export function setReminder(content: string, timestamp: string): void {
  console.log(`----\nSetting the following reminder for ${timestamp}:\n${content}\n----`);
}

// ---- schemas --------------------------------------------------------------------------------

export const getCurrentDatetimeSchema: Tool = {
  name: "get_current_datetime",
  description:
    "Returns the current date and time formatted according to the specified format string. This tool provides the current system time formatted as a string. Use this tool when you need to know the current date and time, such as for timestamping records, calculating time differences, or displaying the current time to users. The default format returns the date and time in ISO-like format (YYYY-MM-DD HH:MM:SS).",
  input_schema: {
    type: "object",
    properties: {
      date_format: {
        type: "string",
        description:
          "A string specifying the format of the returned datetime. Uses Python's strftime format codes. For example, '%Y-%m-%d' returns just the date in YYYY-MM-DD format, '%H:%M:%S' returns just the time in HH:MM:SS format, '%B %d, %Y' returns a date like 'May 07, 2025'. The default is '%Y-%m-%d %H:%M:%S' which returns a complete timestamp like '2025-05-07 14:32:15'.",
        default: "%Y-%m-%d %H:%M:%S",
      },
    },
    required: [],
  },
};

export const addDurationToDatetimeSchema: Tool = {
  name: "add_duration_to_datetime",
  description:
    "Adds a specified duration to a datetime string and returns the resulting datetime in a detailed format. This tool converts an input datetime string to a datetime object, adds the specified duration in the requested unit, and returns a formatted string of the resulting datetime. It handles various time units including seconds, minutes, hours, days, weeks, months, and years, with special handling for month and year calculations to account for varying month lengths and leap years. The output is always returned in a detailed format that includes the day of the week, month name, day, year, and time with AM/PM indicator (e.g., 'Thursday, April 03, 2025 10:30:00 AM').",
  input_schema: {
    type: "object",
    properties: {
      datetime_str: {
        type: "string",
        description: "The input datetime string to which the duration will be added. This should be formatted according to the input_format parameter.",
      },
      duration: {
        type: "number",
        description: "The amount of time to add to the datetime. Can be positive (for future dates) or negative (for past dates). Defaults to 0.",
      },
      unit: {
        type: "string",
        description: "The unit of time for the duration. Must be one of: 'seconds', 'minutes', 'hours', 'days', 'weeks', 'months', or 'years'. Defaults to 'days'.",
      },
      input_format: {
        type: "string",
        description: "The format string for parsing the input datetime_str, using strptime format codes. For example, '%Y-%m-%d' for ISO format dates like '2025-04-03'. Defaults to '%Y-%m-%d'.",
      },
    },
    required: ["datetime_str"],
  },
};

export const setReminderSchema: Tool = {
  name: "set_reminder",
  description:
    "Creates a timed reminder that will notify the user at the specified time with the provided content. This tool schedules a notification to be delivered to the user at the exact timestamp provided. It should be used when a user wants to be reminded about something specific at a future point in time. The reminder system will store the content and timestamp, then trigger a notification through the user's preferred notification channels (mobile alerts, email, etc.) when the specified time arrives. Reminders are persisted even if the application is closed or the device is restarted. Users can rely on this function for important time-sensitive notifications such as meetings, tasks, medication schedules, or any other time-bound activities.",
  input_schema: {
    type: "object",
    properties: {
      content: {
        type: "string",
        description: "The message text that will be displayed in the reminder notification. This should contain the specific information the user wants to be reminded about, such as 'Take medication', 'Join video call with team', or 'Pay utility bills'.",
      },
      timestamp: {
        type: "string",
        description: "The exact date and time when the reminder should be triggered, formatted as an ISO 8601 timestamp (YYYY-MM-DDTHH:MM:SS) or a Unix timestamp. The system handles all timezone processing internally, ensuring reminders are triggered at the correct time regardless of where the user is located. Users can simply specify the desired time without worrying about timezone configurations.",
      },
    },
    required: ["content", "timestamp"],
  },
};

export const batchToolSchema: Tool = {
  name: "batch_tool",
  description: "Invoke multiple other tool calls simultaneously",
  input_schema: {
    type: "object",
    properties: {
      invocations: {
        type: "array",
        description: "The tool calls to invoke",
        items: {
          type: "object",
          properties: {
            name: { type: "string", description: "The name of the tool to invoke" },
            arguments: { type: "string", description: "The arguments to the tool, encoded as a JSON string" },
          },
          required: ["name", "arguments"],
        },
      },
    },
    required: ["invocations"],
  },
};

export const articleSummarySchema: Tool = {
  name: "article_summary",
  description: "Extracts structured data from articles",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string" },
      author: { type: "string" },
      key_insights: { type: "array", items: { type: "string" } },
    },
  },
};

// ---- dispatcher + conversation loop ---------------------------------------------------------

type Input = Record<string, any>;
export type ToolRunner = (name: string, input: Input) => unknown | Promise<unknown>;

/** Dispatcher for the date/reminder/batch tools. */
export const runTool: ToolRunner = (name, input) => {
  switch (name) {
    case "get_current_datetime":
      return getCurrentDatetime(input.date_format);
    case "add_duration_to_datetime":
      return addDurationToDatetime(input.datetime_str, input.duration, input.unit, input.input_format);
    case "set_reminder":
      return setReminder(input.content, input.timestamp);
    case "batch_tool":
      return runBatch(input.invocations);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
};

/** Runs several tool invocations (each with JSON-string arguments) and returns their outputs. */
export function runBatch(invocations: { name: string; arguments: string }[] = []) {
  const outputs = [];
  for (const inv of invocations) {
    const output = runTool(inv.name, JSON.parse(inv.arguments));
    outputs.push({ tool_name: inv.name, output });
  }
  return outputs;
}

/** Execute every tool_use block of a message and build the tool_result blocks for the next user turn. */
export async function runTools(message: Message, run: ToolRunner = runTool): Promise<ToolResultBlockParam[]> {
  const requests = message.content.filter((b): b is ToolUseBlock => b.type === "tool_use");
  const results: ToolResultBlockParam[] = [];
  for (const req of requests) {
    try {
      const output = await run(req.name, req.input as Input);
      results.push({ type: "tool_result", tool_use_id: req.id, content: JSON.stringify(output ?? null), is_error: false });
    } catch (e) {
      results.push({ type: "tool_result", tool_use_id: req.id, content: `Error: ${(e as Error).message}`, is_error: true });
    }
  }
  return results;
}

/** Keep calling Claude until it stops asking for tools. */
export async function runConversation(
  messages: Messages,
  tools: ToolUnion[],
  run: ToolRunner = runTool,
  opts: { system?: string } = {},
): Promise<Messages> {
  while (true) {
    const response = await chatMessage(messages, { ...opts, tools });
    addMessage(messages, response.content, "assistant");
    console.log("Assistant:", textOf(response));

    if (response.stop_reason !== "tool_use") break;

    addMessage(messages, await runTools(response, run), "user");
  }
  return messages;
}

// The built-in text editor tool. Claude knows the schema; we only declare it and implement the commands.
// Tool version strings: https://docs.anthropic.com/en/docs/agents-and-tools/tool-use/text-editor-tool
// Runs inside ./sandbox so it can't touch the rest of the repo.
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { addMessage, type Messages } from "../shared/index.js";
import { runConversation, type ToolRunner } from "./tools.js";
import { TextEditorTool } from "./text-editor.js";

const sandbox = join(dirname(fileURLToPath(import.meta.url)), "sandbox");
mkdirSync(sandbox, { recursive: true });
const seed = join(sandbox, "main.ts");
if (!existsSync(seed)) writeFileSync(seed, 'export function greeting(): string {\n  return "Hello! How can I assist you today?";\n}\n');

const editor = new TextEditorTool(sandbox);

const run: ToolRunner = (name, input) => {
  if (name !== "str_replace_based_edit_tool") throw new Error(`Unknown tool name: ${name}`);
  switch (input.command) {
    case "view": return editor.view(input.path, input.view_range);
    case "str_replace": return editor.strReplace(input.path, input.old_str, input.new_str);
    case "create": return editor.create(input.path, input.file_text);
    case "insert": return editor.insert(input.path, input.insert_line, input.new_str);
    case "undo_edit": return editor.undoEdit(input.path);
    default: throw new Error(`Unknown text editor command: ${input.command}`);
  }
};

const textEditSchema = { type: "text_editor_20250728", name: "str_replace_based_edit_tool" } as const;

const messages: Messages = [];
addMessage(
  messages,
  `
    Open the main.ts file and write out a function to calculate pi to the 5th decimal place.

    Then create a test.ts to test your implementation of the pi function.
    `,
  "user",
);
await runConversation(messages, [textEditSchema], run);

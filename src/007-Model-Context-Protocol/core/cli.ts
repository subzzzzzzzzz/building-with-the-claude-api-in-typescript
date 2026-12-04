// Interactive CLI with Tab-completion: "@" completes document ids, "/" completes prompt commands.
// (Python used prompt_toolkit's live completion menu; Node's readline supports Tab completion.)
import { createInterface, type Interface } from "node:readline/promises";
import type { Prompt } from "@modelcontextprotocol/sdk/types.js";
import type { CliChat } from "./cli-chat.js";

export class CliApp {
  private resources: string[] = [];
  private prompts: Prompt[] = [];
  private rl?: Interface;

  constructor(private agent: CliChat) {}

  async initialize() {
    await this.refreshResources();
    await this.refreshPrompts();
  }

  private async refreshResources() {
    try {
      this.resources = await this.agent.listDocIds();
    } catch (e) {
      console.log(`Error refreshing resources: ${e}`);
    }
  }

  private async refreshPrompts() {
    try {
      this.prompts = await this.agent.listPrompts();
    } catch (e) {
      console.log(`Error refreshing prompts: ${e}`);
    }
  }

  /** readline completer: returns [candidates, substringBeingCompleted]. */
  private complete = (line: string): [string[], string] => {
    // "@doc" mention anywhere in the line
    const at = line.lastIndexOf("@");
    if (at !== -1 && !/\s/.test(line.slice(at + 1))) {
      const prefix = line.slice(at + 1);
      return [this.resources.filter((r) => r.toLowerCase().startsWith(prefix.toLowerCase())), prefix];
    }

    if (line.startsWith("/")) {
      const parts = line.slice(1).split(/\s+/);
      // "/comm" -> command names
      if (parts.length === 1) {
        const prefix = parts[0]!;
        return [this.prompts.map((p) => p.name).filter((n) => n.startsWith(prefix)), prefix];
      }
      // "/command doc" -> document ids
      if (parts.length === 2) {
        const prefix = parts[1]!;
        return [this.resources.filter((r) => r.toLowerCase().startsWith(prefix.toLowerCase())), prefix];
      }
    }
    return [[], line];
  };

  async run() {
    this.rl = createInterface({ input: process.stdin, output: process.stdout, completer: this.complete });
    this.rl.on("close", () => process.exit(0));
    console.log('Tip: "@" + Tab completes documents, "/" + Tab lists commands. Ctrl+C to quit.\n');

    while (true) {
      const userInput = (await this.rl.question("> ")).trim();
      if (!userInput) continue;
      try {
        const response = await this.agent.run(userInput);
        console.log(`\nResponse:\n${response}\n`);
      } catch (e) {
        console.log(`Error: ${(e as Error).message}`);
      }
    }
  }
}

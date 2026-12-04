// Entry point: spawn the document MCP server (plus any extra server scripts) and start the CLI chat.
//   npx tsx src/007-Model-Context-Protocol/main.ts [extra-server-script.ts ...]
import "../shared/client.js"; // load .env
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { MCPClient, withClients } from "./mcp-client.js";
import { Claude } from "./core/claude.js";
import { CliChat } from "./core/cli-chat.js";
import { CliApp } from "./core/cli.js";

const claudeModel = process.env.CLAUDE_MODEL ?? "";
if (!claudeModel) throw new Error("Error: CLAUDE_MODEL cannot be empty. Update .env");
if (!process.env.ANTHROPIC_API_KEY) throw new Error("Error: ANTHROPIC_API_KEY cannot be empty. Update .env");

const here = dirname(fileURLToPath(import.meta.url));
// Run TS servers through the tsx loader using the current Node binary (portable across OSes).
const tsServer = (script: string) => new MCPClient(process.execPath, ["--import", "tsx", script]);

const docClient = tsServer(join(here, "server.ts"));
const clients: Record<string, MCPClient> = { doc_client: docClient };
for (const [i, script] of process.argv.slice(2).entries()) clients[`client_${i}_${script}`] = tsServer(script);

await withClients(Object.values(clients), async () => {
  const chat = new CliChat(docClient, clients, new Claude(claudeModel));
  const cli = new CliApp(chat);
  await cli.initialize();
  await cli.run();
});

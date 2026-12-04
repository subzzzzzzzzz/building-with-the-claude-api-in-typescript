// Files API + code execution: upload a CSV, let Claude run Python in a sandbox container to analyze
// it, then download the generated artifacts (plots, etc.). Both features are in beta.
import { createReadStream, writeFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { toFile } from "@anthropic-ai/sdk";
import { client, SONNET_45 } from "../shared/index.js";
import { dataPath } from "./lib.js";

const BETAS = ["code-execution-2025-08-25", "files-api-2025-04-14"] as const;

const MIME: Record<string, string> = {
  ".pdf": "application/pdf", ".txt": "text/plain", ".md": "text/plain", ".py": "text/plain",
  ".js": "text/plain", ".html": "text/plain", ".css": "text/plain", ".csv": "text/csv",
  ".json": "application/json", ".xml": "application/xml",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel", ".jpeg": "image/jpeg", ".jpg": "image/jpeg",
  ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp",
};

export async function upload(filePath: string) {
  const mime = MIME[extname(filePath).toLowerCase()];
  if (!mime) throw new Error(`Unknown mimetype for extension: ${extname(filePath)}`);
  return client.beta.files.upload({ file: await toFile(createReadStream(filePath), basename(filePath), { type: mime }), betas: [...BETAS] });
}
export const listFiles = () => client.beta.files.list({ betas: [...BETAS] });
export const deleteFile = (id: string) => client.beta.files.delete(id, { betas: [...BETAS] });
export const getMetadata = (id: string) => client.beta.files.retrieveMetadata(id, { betas: [...BETAS] });

export async function downloadFile(id: string, filename?: string) {
  const res = await client.beta.files.download(id, { betas: [...BETAS] });
  const name = filename ?? (await getMetadata(id)).filename;
  writeFileSync(name, Buffer.from(await res.arrayBuffer()));
  return name;
}

const fileMetadata = await upload(dataPath("streaming.csv"));
console.log("Uploaded:", fileMetadata);

const response = await client.beta.messages.create({
  model: SONNET_45,
  max_tokens: 10000,
  betas: [...BETAS],
  thinking: { type: "enabled", budget_tokens: 2000 },
  tools: [{ type: "code_execution_20250825", name: "code_execution" }],
  messages: [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `
Run a detailed analysis to determine major drivers of churn.
Your final output should include at least one detailed plot summarizing your findings.

Critical note: Every time you execute code, you're starting with a completely clean slate.
No variables or library imports from previous executions exist. You need to redeclare/reimport all variables/libraries.
            `,
        },
        { type: "container_upload", file_id: fileMetadata.id },
      ],
    },
  ],
});

// Print Claude's text and find any files created by code execution.
const createdFileIds: string[] = [];
for (const block of response.content) {
  if (block.type === "text") console.log(block.text);
  // Files produced by the sandbox appear as file_id references inside code execution results.
  const json = JSON.stringify(block);
  for (const m of json.matchAll(/"file_id":"(file_[A-Za-z0-9]+)"/g)) createdFileIds.push(m[1]!);
}

// Download generated artifacts (e.g. plots) next to the script's cwd.
for (const id of new Set(createdFileIds)) {
  if (id === fileMetadata.id) continue;
  console.log("Downloaded:", await downloadFile(id));
}

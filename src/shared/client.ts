import { config } from "dotenv";
import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

// Load .env from ts/ first, then fall back to the repo root (shared with the Python version).
const here = dirname(fileURLToPath(import.meta.url));
for (const p of [resolve(here, "../../.env"), resolve(here, "../../../.env")]) {
  if (existsSync(p)) config({ path: p, quiet: true });
}

export const client = new Anthropic();

export const SONNET = process.env.CLAUDE_MODEL ?? "claude-sonnet-5-5";
export const HAIKU = "claude-haiku-4-5";

/** Module 006 notebooks (thinking, citations, ...) used Sonnet 4.5, which is retired; use the current Sonnet. */
export const SONNET_45 = SONNET;

import path from "node:path";
import { config } from "dotenv";

// Load `.env` from ts/ first, then the repo root (the Python notebooks'
// `.env`). Earlier files win, so ts/.env overrides the root one.
const tsDir = path.resolve(import.meta.dirname, "../..");
const repoRoot = path.resolve(tsDir, "..");

config({
  path: [path.join(tsDir, ".env"), path.join(repoRoot, ".env")],
  quiet: true,
});

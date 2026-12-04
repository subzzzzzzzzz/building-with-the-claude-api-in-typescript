import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
export const dataPath = (file: string) => join(here, "data", file);
export const readReport = () => readFileSync(dataPath("report.md"), "utf8");

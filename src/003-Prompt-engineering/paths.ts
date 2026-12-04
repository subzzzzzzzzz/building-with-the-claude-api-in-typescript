import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
export const dataPath = (file: string) => join(here, "data", file);
export const outputPath = (file: string) => join(here, "output", file);
/** Pass --regen to regenerate datasets instead of reusing the checked-in ones. */
export const regen = process.argv.includes("--regen");

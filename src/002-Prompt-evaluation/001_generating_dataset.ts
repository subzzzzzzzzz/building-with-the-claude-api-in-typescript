// Generate an eval dataset with Claude and save it to disk.
import { writeJson } from "../shared/index.js";
import { generateDataset } from "./lib.js";
import { dataPath } from "./paths.js";

const dataset = await generateDataset();
writeJson(dataPath("dataset.generated.json"), dataset);
console.log(dataset);

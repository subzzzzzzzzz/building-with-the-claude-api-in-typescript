// Generate an eval dataset with Claude and save it to disk.
import { writeJson } from "../shared/index";
import { generateDataset } from "./lib";
import { dataPath } from "./paths";

const dataset = await generateDataset();
writeJson(dataPath("dataset.generated.json"), dataset);
console.log(dataset);

// TypeScript implementation of the client side of Claude's built-in text editor tool.
// Claude sends commands (view / str_replace / create / insert / undo_edit); WE execute them.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, normalize, resolve, sep } from "node:path";

export class TextEditorTool {
  readonly baseDir: string;
  readonly backupDir: string;

  constructor(baseDir = "", backupDir = "") {
    this.baseDir = resolve(baseDir || process.cwd());
    this.backupDir = backupDir || join(this.baseDir, ".backups");
    mkdirSync(this.backupDir, { recursive: true });
  }

  private validatePath(filePath: string): string {
    const abs = normalize(resolve(this.baseDir, filePath));
    if (abs !== this.baseDir && !abs.startsWith(this.baseDir + sep)) {
      throw new Error(`Access denied: Path '${filePath}' is outside the allowed directory`);
    }
    return abs;
  }

  private backupFile(absPath: string): void {
    if (!existsSync(absPath)) return;
    const mtime = Math.round(statSync(absPath).mtimeMs / 1000);
    copyFileSync(absPath, join(this.backupDir, `${basename(absPath)}.${mtime}`));
  }

  private restoreBackup(absPath: string): string {
    const name = basename(absPath);
    const backups = readdirSync(this.backupDir).filter((f) => f.startsWith(name + "."));
    if (!backups.length) throw new Error("No previous edits to undo");
    const latest = backups.sort().reverse()[0]!;
    copyFileSync(join(this.backupDir, latest), absPath);
    return `Successfully restored ${absPath} from backup`;
  }

  view(filePath: string, viewRange?: [number, number]): string {
    const abs = this.validatePath(filePath);
    if (!existsSync(abs)) throw new Error("File not found");
    if (statSync(abs).isDirectory()) return readdirSync(abs).join("\n");

    const lines = readFileSync(abs, "utf8").split("\n");
    let start = 1;
    let selected = lines;
    if (viewRange) {
      start = viewRange[0];
      const end = viewRange[1] === -1 ? lines.length : viewRange[1];
      selected = lines.slice(start - 1, end);
    }
    return selected.map((line, i) => `${start + i}: ${line}`).join("\n");
  }

  strReplace(filePath: string, oldStr: string, newStr: string): string {
    const abs = this.validatePath(filePath);
    if (!existsSync(abs)) throw new Error("File not found");
    const content = readFileSync(abs, "utf8");
    const count = oldStr ? content.split(oldStr).length - 1 : 0;
    if (count === 0) throw new Error("No match found for replacement. Please check your text and try again.");
    if (count > 1) throw new Error(`Found ${count} matches for replacement text. Please provide more context to make a unique match.`);
    this.backupFile(abs);
    writeFileSync(abs, content.replace(oldStr, () => newStr)); // fn form: don't interpret "$&" etc.
    return "Successfully replaced text at exactly one location.";
  }

  create(filePath: string, fileText: string): string {
    const abs = this.validatePath(filePath);
    if (existsSync(abs)) throw new Error("File already exists. Use str_replace to modify it.");
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, fileText);
    return `Successfully created ${filePath}`;
  }

  insert(filePath: string, insertLine: number, newStr: string): string {
    const abs = this.validatePath(filePath);
    if (!existsSync(abs)) throw new Error("File not found");
    this.backupFile(abs);

    const lines = readFileSync(abs, "utf8").split(/(?<=\n)/); // keep line endings (readlines semantics)
    if (lines.length && !lines[lines.length - 1]!.endsWith("\n")) newStr = "\n" + newStr;

    if (insertLine === 0) lines.unshift(newStr + "\n");
    else if (insertLine > 0 && insertLine <= lines.length) lines.splice(insertLine, 0, newStr + "\n");
    else throw new Error(`Line number ${insertLine} is out of range. File has ${lines.length} lines.`);

    writeFileSync(abs, lines.join(""));
    return `Successfully inserted text after line ${insertLine}`;
  }

  undoEdit(filePath: string): string {
    const abs = this.validatePath(filePath);
    if (!existsSync(abs)) throw new Error("File not found");
    return this.restoreBackup(abs);
  }
}

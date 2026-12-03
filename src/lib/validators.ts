import { spawnSync } from "node:child_process";

export type SyntaxFormat = "json" | "python" | "regex";

export function validateJson(text: string): number {
  try {
    JSON.parse(text.trim());
    return 10;
  } catch {
    return 0;
  }
}

/**
 * Note: this uses JavaScript's RegExp dialect, which differs slightly from
 * Python's `re` used in the original notebook (e.g. named groups, flags).
 */
export function validateRegex(text: string): number {
  try {
    new RegExp(text.trim());
    return 10;
  } catch {
    return 0;
  }
}

let pythonWarned = false;

/**
 * There is no Python parser in Node, so (like `ast.parse` in the notebook) we
 * ask a local Python interpreter. Returns `null` if Python isn't available.
 */
export function validatePython(text: string): number | null {
  const script = "import ast, sys; ast.parse(sys.stdin.read())";
  for (const exe of ["python", "python3", "py"]) {
    // Probe first: on Windows `python` can be a Store stub that exits non-zero.
    const probe = spawnSync(exe, ["--version"], { encoding: "utf8" });
    if (probe.error || probe.status !== 0) continue;
    const r = spawnSync(exe, ["-X", "utf8", "-I", "-c", script], {
      input: text.trim(),
      encoding: "utf8",
    });
    if (r.error) continue;
    return r.status === 0 ? 10 : 0;
  }
  if (!pythonWarned) {
    console.warn("[warn] Python not found on PATH; skipping Python syntax validation.");
    pythonWarned = true;
  }
  return null;
}

/** Syntax score 0 or 10, or `null` when the check could not be performed. */
export function gradeSyntax(response: string, format: string): number | null {
  if (format === "json") return validateJson(response);
  if (format === "python") return validatePython(response);
  return validateRegex(response);
}

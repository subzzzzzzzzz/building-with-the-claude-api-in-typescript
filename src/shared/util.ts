import pLimit from "p-limit";
import { readFileSync, writeFileSync } from "node:fs";

export const readJson = <T = unknown>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
export const writeJson = (path: string, data: unknown) => writeFileSync(path, JSON.stringify(data, null, 2));

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Run async tasks with bounded concurrency, preserving input order (replacement for ThreadPoolExecutor). */
export async function mapLimit<T, R>(items: T[], concurrency: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const limit = pLimit(concurrency);
  return Promise.all(items.map((item, i) => limit(() => fn(item, i))));
}

export const dedent = (s: string) => {
  const lines = s.replace(/^\n/, "").split("\n");
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)![0].length));
  return lines.map((l) => l.slice(indent)).join("\n").trimEnd();
};

/** Python-style prompt template rendering: replaces {name} (single pass) and unescapes {{ }}. */
export function render(template: string, vars: Record<string, unknown>): string {
  return template
    .replace(/\{([^{}]+)\}/g, (m, key: string) => (key in vars ? String(vars[key]) : m))
    .replaceAll("{{", "{")
    .replaceAll("}}", "}");
}

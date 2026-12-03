/** Port of Python's textwrap.dedent (whitespace-only lines are normalised). */
export function dedent(text: string): string {
  const lines = text.split("\n").map((l) => (l.trim() === "" ? "" : l));
  let margin: string | undefined;
  for (const line of lines) {
    if (line === "") continue;
    const indent = /^[ \t]*/.exec(line)![0];
    if (margin === undefined) {
      margin = indent;
    } else if (!indent.startsWith(margin)) {
      let i = 0;
      while (i < margin.length && i < indent.length && margin[i] === indent[i]) i++;
      margin = margin.slice(0, i);
    }
  }
  if (!margin) return lines.join("\n");
  const m = margin.length;
  return lines.map((l) => (l === "" ? l : l.slice(m))).join("\n");
}

/**
 * Port of the notebooks' `render`: replaces `{name}` placeholders found in
 * `variables`, leaves unknown placeholders alone, then unescapes `{{` / `}}`.
 */
export function render(template: string, variables: Record<string, unknown>): string {
  const placeholders = template.match(/\{[^{}]+\}/g) ?? [];
  let result = template;
  for (const raw of placeholders) {
    const name = raw.slice(1, -1);
    if (Object.hasOwn(variables, name)) {
      result = result.split(raw).join(String(variables[name]));
    }
  }
  return result.replaceAll("{{", "{").replaceAll("}}", "}");
}

export function mean(values: number[]): number {
  if (values.length === 0) throw new Error("mean() of empty list");
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Strip the fence residue and parse JSON produced via prefill + stop sequence. */
export function parseJson<T = unknown>(text: string): T {
  try {
    return JSON.parse(text.trim()) as T;
  } catch (err) {
    throw new Error(
      `Model did not return valid JSON: ${(err as Error).message}\n--- raw text ---\n${text}`,
    );
  }
}

export function escapeHtml(value: unknown): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Run `fn` over `items` with at most `limit` in flight. `onSettled` fires in
 * completion order (like Python's `as_completed`). Never rejects: each outcome
 * is delivered as either `{ok:true,value}` or `{ok:false,error}`.
 */
export type Outcome<T> = { ok: true; value: T } | { ok: false; error: unknown };

export async function runPool<I, O>(
  items: readonly I[],
  limit: number,
  fn: (item: I) => Promise<O>,
  onSettled: (outcome: Outcome<O>, item: I) => void,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++] as I;
      try {
        onSettled({ ok: true, value: await fn(item) }, item);
      } catch (error) {
        onSettled({ ok: false, error }, item);
      }
    }
  };
  const workers = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workers }, worker));
}

/** Logs "<label> n/total" every time progress crosses a new 20% milestone. */
export function makeProgressLogger(total: number, label: string) {
  let completed = 0;
  let lastReported = 0;
  return () => {
    completed++;
    const milestone = Math.floor(Math.floor((completed / total) * 100) / 20) * 20;
    if (milestone > lastReported) {
      console.log(`${label} ${completed}/${total} test cases`);
      lastReported = milestone;
    }
  };
}

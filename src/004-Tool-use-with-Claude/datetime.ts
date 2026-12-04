// Minimal strftime/strptime (Python format codes) — enough for the tool-use notebooks.
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number, w = 2) => String(n).padStart(w, "0");

export function strftime(d: Date, fmt: string): string {
  const h12 = d.getHours() % 12 || 12;
  const map: Record<string, string> = {
    Y: String(d.getFullYear()),
    y: pad(d.getFullYear() % 100),
    m: pad(d.getMonth() + 1),
    d: pad(d.getDate()),
    H: pad(d.getHours()),
    I: pad(h12),
    M: pad(d.getMinutes()),
    S: pad(d.getSeconds()),
    p: d.getHours() < 12 ? "AM" : "PM",
    A: DAYS[d.getDay()]!,
    a: DAYS[d.getDay()]!.slice(0, 3),
    B: MONTHS[d.getMonth()]!,
    b: MONTHS[d.getMonth()]!.slice(0, 3),
    "%": "%",
  };
  return fmt.replace(/%([A-Za-z%])/g, (m, c: string) => map[c] ?? m);
}

export function strptime(str: string, fmt: string): Date {
  const fields: Record<string, number> = { Y: 1900, m: 1, d: 1, H: 0, M: 0, S: 0 };
  let pm: boolean | null = null;
  const order: string[] = [];
  const re = fmt
    .replace(/[.*+?^${}()|[\]\\]/g, (c) => (c === "%" ? c : `\\${c}`))
    .replace(/%([A-Za-z%])/g, (_m, c: string) => {
      order.push(c);
      switch (c) {
        case "Y": return "(\\d{4})";
        case "p": return "(AM|PM|am|pm)";
        case "B": return `(${MONTHS.join("|")})`;
        case "b": return `(${MONTHS.map((m) => m.slice(0, 3)).join("|")})`;
        case "A": return `(${DAYS.join("|")})`;
        case "a": return `(${DAYS.map((m) => m.slice(0, 3)).join("|")})`;
        case "%": return "%";
        default: return "(\\d{1,2})";
      }
    });
  const m = new RegExp(`^${re}$`).exec(str.trim());
  if (!m) throw new Error(`time data '${str}' does not match format '${fmt}'`);
  order.forEach((c, i) => {
    const v = m[i + 1]!;
    if (c === "p") pm = v.toUpperCase() === "PM";
    else if (c === "B") fields.m = MONTHS.indexOf(v) + 1;
    else if (c === "b") fields.m = MONTHS.findIndex((x) => x.slice(0, 3) === v) + 1;
    else if (c === "I") fields.H = Number(v) % 12;
    else if (c === "y") fields.Y = 2000 + Number(v);
    else if (c in fields) fields[c] = Number(v);
  });
  if (pm) fields.H = (fields.H ?? 0) + 12;
  return new Date(fields.Y!, fields.m! - 1, fields.d!, fields.H!, fields.M!, fields.S!);
}

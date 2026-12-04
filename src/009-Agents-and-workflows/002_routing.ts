// Routing workflow: a classifier step picks which specialised handler runs.
//   Input -> [Router] -> technical | billing | general
import { chatJson, chat, HAIKU } from "../shared/index.js";

type Route = "technical" | "billing" | "general";

const HANDLERS: Record<Route, string> = {
  technical: "You are a senior support engineer. Diagnose the problem step by step and give concrete troubleshooting steps.",
  billing: "You are a billing specialist. Be precise about charges, refunds and timelines. Never invent account details.",
  general: "You are a friendly customer support agent. Answer briefly and point to the right resource if needed.",
};

export async function classify(message: string): Promise<Route> {
  const { route } = await chatJson<{ route: Route }>(
    [
      {
        role: "user",
        content: `Classify this customer message as "technical", "billing" or "general".
Respond as JSON: {"route": "..."}

<message>
${message}
</message>`,
      },
    ],
    { model: HAIKU, temperature: 0 },
  );
  return route in HANDLERS ? route : "general";
}

export async function handle(message: string): Promise<{ route: Route; reply: string }> {
  const route = await classify(message);
  const reply = await chat([{ role: "user", content: message }], { model: HAIKU, system: HANDLERS[route], maxTokens: 800 });
  return { route, reply };
}

if (process.argv[1]?.endsWith("002_routing.ts")) {
  for (const msg of [
    "The app crashes every time I open the settings page on Android 14.",
    "I was charged twice for my March subscription.",
    "What are your support hours?",
  ]) {
    const { route, reply } = await handle(msg);
    console.log(`\n[${route}] ${msg}\n${reply}`);
  }
}

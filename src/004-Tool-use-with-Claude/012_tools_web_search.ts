// The built-in web search tool (executed server-side by Anthropic — no function to write).
// Your organization must enable it: https://console.anthropic.com/settings/privacy
import type { WebSearchTool20250305 } from "@anthropic-ai/sdk/resources/messages";
import { addMessage, chatMessage, type Messages } from "../shared/index.js";

const webSearchSchema: WebSearchTool20250305 = {
  type: "web_search_20250305",
  name: "web_search",
  max_uses: 5,
  allowed_domains: ["nih.gov"],
};

const messages: Messages = [];
addMessage(messages, "What's the best exercise for gaining leg muscle?", "user");

const response = await chatMessage(messages, { tools: [webSearchSchema], maxTokens: 2000 });
console.log(JSON.stringify(response.content, null, 2));

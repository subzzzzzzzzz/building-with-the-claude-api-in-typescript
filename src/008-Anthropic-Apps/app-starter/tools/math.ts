import { z } from "zod";

/** Reference tool: shows the expected definition pattern (name, description, zod params, handler). */
export const addTool = {
  name: "add",
  description: `Add two numbers together.

Takes two numerical inputs and returns their sum. This tool handles integers and floating point numbers.

When to use:
- When you need to perform simple addition
- When you need precise numerical calculation

Examples:
add(2, 3) -> 5
add(2.5, 3.5) -> 6`,
  inputSchema: {
    a: z.number().describe("First number to add"),
    b: z.number().describe("Second number to add"),
  },
};

export function add(a: number, b: number): number {
  return a + b;
}

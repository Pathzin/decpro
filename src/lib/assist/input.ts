import { assistTools, type AssistTool } from "./types";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validAssistScope(tool: string, event: string, category: string): tool is AssistTool {
  return Object.hasOwn(assistTools, tool) && (!event || uuid.test(event)) && category.length <= 100;
}

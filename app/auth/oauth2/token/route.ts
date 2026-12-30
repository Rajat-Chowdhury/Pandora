import { mcpAuth } from "@/lib/mcp-auth";

export const POST = (request: Request) => mcpAuth().handler(request);

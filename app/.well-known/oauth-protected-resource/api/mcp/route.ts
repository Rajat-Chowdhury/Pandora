import { connection } from "next/server";
import { mcpAuth } from "@/lib/mcp-auth";

export async function GET(request: Request) {
  await connection(); // never prerender: it reads the database
  return mcpAuth().handler(request);
}

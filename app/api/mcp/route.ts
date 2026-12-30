import { createMcpHandler } from "@modelcontextprotocol/server";
import { withGrant } from "@/lib/mcp-auth";
import { libraryServer } from "@/lib/mcp-server";

// The connector address (docs/MCP.md). Stateless: every request brings a token and gets a fresh server for that person.
const handle = (request: Request) => withGrant((authorized, grant) =>
  createMcpHandler(() => libraryServer(grant), { maxRequestBodySize: 64 * 1024, onerror: (error) => console.error("Connector request failed", error.name) }).fetch(authorized),
)(request);

export { handle as DELETE, handle as GET, handle as POST };

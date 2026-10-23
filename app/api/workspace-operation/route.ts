import { stopWorkspaceOperation, workspaceOperationStatus } from "@/app/app/operation-actions";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.getAll("id");
  return Response.json(await workspaceOperationStatus(ids), { headers });
}

// A separate request can interrupt work while the client's server-action queue is occupied.
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "Invalid origin." }, { status: 403, headers });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Expected JSON." }, { status: 415, headers });
  }
  const text = await request.text();
  if (text.length > 256) return Response.json({ error: "Invalid operation." }, { status: 400, headers });
  try {
    const { id, kind } = JSON.parse(text);
    return Response.json(await stopWorkspaceOperation(id, kind), { headers });
  } catch {
    return Response.json({ error: "Could not stop this operation. Try again." }, { status: 400, headers });
  }
}

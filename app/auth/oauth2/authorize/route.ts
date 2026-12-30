import { readClaims } from "@/lib/auth";
import { mcpAuth } from "@/lib/mcp-auth";

/** Where an AI app sends the person to ask for access. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const { data, error } = await readClaims(request.headers);
  if (error) return new Response("Pandora couldn't check your session. Try again shortly.", { status: 503 });
  // Signed-out visitors stop here, so only people with an account can make Pandora fetch an app's details.
  if (!data) return Response.redirect(new URL(`/connect${url.search}`, url));
  // Always ask, even for an app allowed before.
  url.searchParams.set("prompt", "consent");
  url.searchParams.delete("max_age");
  const response = await mcpAuth().handler(new Request(url, { headers: request.headers }));
  // The library answers some bad requests with bare JSON; a person is looking at this one.
  return response.headers.has("location") ? response : Response.redirect(new URL("/connect/allow?error=invalid_request", url));
}

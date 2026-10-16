import { NextResponse, type NextRequest } from "next/server";
import { connectWithKey } from "@/app/app/ai-actions";
import { PKCE_COOKIE } from "@/lib/secret-box";

/** OpenRouter redirects here with ?code&state; exchange the code for the user's own key and store it encrypted. */
export async function GET(request: NextRequest) {
  const done = (result: string) => {
    const res = NextResponse.redirect(new URL(`/app?ai=${result}`, request.url));
    res.cookies.delete({ name: PKCE_COOKIE, path: "/ai" });
    return res;
  };

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const [expected, verifier] = (request.cookies.get(PKCE_COOKIE)?.value ?? "").split(".");
  if (!code || !state || !verifier || state !== expected) return done("cancelled"); // denied, expired or forged

  let key: string | undefined;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/auth/keys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: "S256" }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) key = ((await res.json()) as { key?: string }).key;
  } catch {
    // network failure: treated like a failed exchange below
  }
  if (!key) return done("failed");

  const saved = await connectWithKey("openrouter", key);
  return done("error" in saved ? "failed" : "connected");
}

import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { PKCE_COOKIE, pkceChallenge, pkceVerifier } from "@/lib/secret-box";
import { createClient } from "@/lib/supabase/server";

/** "Connect AI": sends the signed-in user to OpenRouter's OAuth PKCE consent (D-64). */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return NextResponse.redirect(new URL("/login?next=/app", request.url));

  const verifier = pkceVerifier();
  const state = randomBytes(16).toString("base64url"); // CSRF: the callback must bring this back
  const auth = new URL("https://openrouter.ai/auth");
  auth.searchParams.set("callback_url", new URL("/ai/callback", request.url).href);
  auth.searchParams.set("code_challenge", pkceChallenge(verifier));
  auth.searchParams.set("code_challenge_method", "S256");
  auth.searchParams.set("state", state);
  auth.searchParams.set("key_label", "Pandora");

  const res = NextResponse.redirect(auth);
  res.cookies.set(PKCE_COOKIE, `${state}.${verifier}`, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/ai",
    maxAge: 600, // OpenRouter codes expire after 10 minutes
  });
  return res;
}

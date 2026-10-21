import { NextResponse, type NextRequest } from "next/server";
import { GOOGLE_COOKIE } from "@/lib/google-oauth";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

// Google returns here (D-287): check the one-time state, trade the code for Google's signed ID token, then let
// Supabase verify it with the raw nonce. The client secret stays on the server.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const fail = NextResponse.redirect(new URL("/login?error=google", origin));
  fail.cookies.delete({ name: GOOGLE_COOKIE, path: "/auth/google" });

  let saved: { state?: string; verifier?: string; nonce?: string; next?: string } = {};
  try { saved = JSON.parse(request.cookies.get(GOOGLE_COOKIE)?.value ?? "{}"); } catch {}
  const code = searchParams.get("code");
  if (!code || !saved.state || searchParams.get("state") !== saved.state || !saved.verifier || !saved.nonce) return fail;

  const token: { id_token?: string } = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      code_verifier: saved.verifier,
      redirect_uri: `${origin}/auth/google`,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(10_000),
  }).then((r) => (r.ok ? r.json() : {}), () => ({}));
  if (!token.id_token) return fail;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: token.id_token, nonce: saved.nonce });
  if (error) return fail;

  const done = NextResponse.redirect(new URL(safeNext(saved.next), origin));
  done.cookies.delete({ name: GOOGLE_COOKIE, path: "/auth/google" });
  return done;
}

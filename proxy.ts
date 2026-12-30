import { NextResponse, type NextRequest } from "next/server";
import { readClaims } from "@/lib/auth";
import { userDb } from "@/lib/db";

// Refreshes the session cookie on navigation and does the optimistic auth redirects.
// Pages still verify the user themselves; this only saves a render.
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // The public demo is a checked-in collection, independent of the visitor's account.
  if (pathname === "/") return NextResponse.next({ request });

  const { data, cookies } = await readClaims(request.headers);
  const refreshed = (response: NextResponse) => {
    cookies.forEach((cookie) => response.headers.append("set-cookie", cookie));
    return response;
  };
  const redirectTo = (path: string) => refreshed(NextResponse.redirect(new URL(path, request.url)));

  if (!data && (pathname === "/app" || pathname.startsWith("/app/"))) {
    return redirectTo(`/login?next=${encodeURIComponent(pathname + search)}`);
  }
  if (!data && pathname === "/reset/new") return redirectTo("/reset");

  if (data && ["/login", "/signup"].includes(pathname)) {
    const { data: profile } = await userDb(data.claims.sub).from("profiles").select("onboarded_at").eq("id", data.claims.sub).maybeSingle();
    if (profile?.onboarded_at) return redirectTo("/app");
  }

  return refreshed(NextResponse.next({ request }));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase session cookie on every navigation and does the optimistic auth redirects.
// Pages still verify the user themselves; this only saves a render.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  // The public demo is a checked-in collection, independent of the visitor's account.
  if (request.nextUrl.pathname === "/") return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie)); // keep refreshed session
    return redirect;
  };

  if (!data && (pathname === "/app" || pathname.startsWith("/app/"))) {
    return redirectTo(`/login?next=${encodeURIComponent(pathname + search)}`);
  }
  if (!data && pathname === "/reset/new") return redirectTo("/reset");

  if (data?.claims.sub && ["/login", "/signup"].includes(pathname)) {
    const {data:profile}=await supabase.from("profiles").select("onboarded_at").eq("id",data.claims.sub).maybeSingle();
    if(profile?.onboarded_at)return redirectTo("/app");
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};

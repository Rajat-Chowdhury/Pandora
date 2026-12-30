import { cookies } from "next/headers";

const COOKIE = "pandora.connect";

/**
 * Keeps an app's request while the person signs in: /connect?<request> → sign-in → /connect → the request again.
 * It waits in a cookie because sign-in carries the return address in its own cookie, which a long request would overflow.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const go = (path: string) => Response.redirect(new URL(path, url));
  const jar = await cookies();
  if (url.search) {
    if (url.search.length > 3000) return go("/connect/allow?error=invalid_request");
    jar.set(COOKIE, url.search, { httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", path: "/connect", maxAge: 600 });
    return go("/login?next=/connect");
  }
  const waiting = jar.get(COOKIE)?.value;
  if (!waiting?.startsWith("?")) return go("/app");
  jar.delete({ name: COOKIE, path: "/connect" });
  return go(`/auth/oauth2/authorize${waiting}`);
}

import { NextResponse, type NextRequest } from "next/server";
import { findUrl } from "@/lib/url";

// Web Share Target landing (FR-4). Apps like X and Instagram often put the link in `text`, not `url`.
export function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const link = findUrl(p.get("url") ?? "") ?? findUrl(p.get("text") ?? "") ?? findUrl(p.get("title") ?? "");
  const target = new URL("/app", request.url);
  if (link) target.searchParams.set("add", link);
  return NextResponse.redirect(target, 303);
}

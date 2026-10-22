// Dribbble returns `id`, but Supabase's generic OAuth2 userinfo parser requires `sub`.
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const authorization = request.headers.get("authorization") ?? "";
  if (!/^Bearer [A-Za-z0-9._~+/-]{1,2048}=*$/i.test(authorization)) return new Response(null, { status: 401, headers });
  try {
    const response = await fetch("https://api.dribbble.com/v2/user", {
      headers: { Authorization: authorization, Accept: "application/json" },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return new Response(null, { status: response.status === 401 || response.status === 403 ? 401 : 502, headers });
    if (Number(response.headers.get("content-length")) > 64_000 || !response.body) {
      await response.body?.cancel();
      throw new Error("Invalid profile");
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 64_000) throw new Error("Profile too large");
        chunks.push(value);
      }
    } finally { await reader.cancel(); }
    const profile = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!Number.isSafeInteger(profile?.id) || profile.id <= 0) throw new Error("Missing identity");
    return Response.json({
      sub: String(profile.id),
      ...(typeof profile.name === "string" && { name: profile.name.slice(0, 200) }),
      ...(typeof profile.login === "string" && { preferred_username: profile.login.slice(0, 200) }),
      ...(typeof profile.avatar_url === "string" && profile.avatar_url.startsWith("https://") && { picture: profile.avatar_url.slice(0, 2048) }),
    }, { headers });
  } catch { return new Response(null, { status: 502, headers }); }
}

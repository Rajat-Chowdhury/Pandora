import "server-only";

/** The public Dribbble profile behind an access token: bounded, fixed host, no email. Null when it can't be trusted. */
export async function dribbbleProfile(token: string) {
  try {
    const response = await fetch("https://api.dribbble.com/v2/user", {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok || !response.body || Number(response.headers.get("content-length")) > 64_000) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 64_000) return null;
        chunks.push(value);
      }
    } finally { await reader.cancel(); }
    const profile = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!Number.isSafeInteger(profile?.id) || profile.id <= 0) return null;
    const text = (value: unknown, max: number) => typeof value === "string" ? value.slice(0, max) : undefined;
    return {
      id: String(profile.id),
      name: text(profile.name, 200),
      username: text(profile.login, 200),
      image: profile.avatar_url?.startsWith?.("https://") ? text(profile.avatar_url, 2048) : undefined,
    };
  } catch { return null; }
}

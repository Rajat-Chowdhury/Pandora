import "server-only";
import { AwsClient } from "aws4fetch";
import type { AdminDb } from "./db";

async function send(path: string, method: "PUT" | "DELETE", body?: Uint8Array<ArrayBuffer>) {
  const s3 = new AwsClient({ accessKeyId: process.env.STORAGE_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY ?? "", service: "s3", region: "ap-southeast-1" });
  const signed = await s3.sign(`${process.env.STORAGE_ENDPOINT}/thumbs/${path}`, { method, body, ...(body && { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } }) });
  // Send the bytes themselves: Next's fetch streams a Request's body, which the storage refuses (501).
  const response = await fetch(signed.url, { method, headers: signed.headers, body, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Storage ${response.status}`);
}

/** Records the thumbnail first, so the per-account limits decide before the file exists; a failed upload is forgotten again. */
export async function putThumb(user: AdminDb, admin: AdminDb, path: string, file: Buffer) {
  const { error } = await admin.rpc("record_thumb", { p_path: path });
  if (error) throw error;
  try {
    await send(path, "PUT", new Uint8Array(file));
  } catch (err) {
    await user.rpc("remove_thumbs", { p_paths: [path] });
    throw err;
  }
}

/** Deletes the caller's own thumbnails. The database returns only paths they own. */
export async function removeThumbs(user: AdminDb, paths: string[]) {
  if (!paths.length) return;
  const { data, error } = await user.rpc("remove_thumbs", { p_paths: paths });
  if (error) return console.warn("Thumbnail cleanup unavailable", error.code);
  const owned = data ?? [];
  // shortcut: a file whose delete fails stays in storage unlisted; add a sweep if the warning ever shows up.
  for (let i = 0; i < owned.length; i += 20) {
    const results = await Promise.allSettled(owned.slice(i, i + 20).map((path) => send(path, "DELETE")));
    if (results.some((r) => r.status === "rejected")) console.warn("Some thumbnail files could not be deleted.");
  }
}

import "server-only";
import dns from "node:dns";
import net from "node:net";
import { Agent, fetch } from "undici";
import { operationSignal, checkOperation } from "./workspace-operation";

// Addresses a user-supplied URL must never reach (SSRF guard, AGENTS.md rule 6).
const blocked = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96]] as const)
  blocked.addSubnet(ip, bits, "ipv6");

export function isBlockedIp(ip: string): boolean {
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1]; // IPv4-mapped IPv6
  if (mapped) return isBlockedIp(mapped);
  const family = net.isIP(ip);
  return family === 0 || blocked.check(ip, family === 4 ? "ipv4" : "ipv6");
}

// Checked at connect time, after DNS, so a hostname can't resolve to an internal address.
const agent = new Agent({
  connect: {
    lookup(hostname, options, cb) {
      dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
        if (err) return cb(err, "", 0);
        if (addresses.some((a) => isBlockedIp(a.address))) return cb(new Error(`Blocked address for ${hostname}`), "", 0);
        if (options.all) return cb(null, addresses); // net asks for all:true with happy-eyeballs
        cb(null, addresses[0].address, addresses[0].family);
      });
    },
  },
});

function assertAllowed(url: URL) {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only http(s) URLs");
  if (url.port && url.port !== "80" && url.port !== "443") throw new Error("Only default ports");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isBlockedIp(host)) throw new Error("Blocked address"); // literals skip DNS lookup
}

/** GET a public URL with redirects re-checked hop by hop, a hard timeout and a byte cap. */
export async function safeFetch(input: string, { maxBytes = 2_000_000, timeoutMs = 5000, accept = "*/*" } = {}) {
  checkOperation();
  const signal = operationSignal(timeoutMs);
  let url = new URL(input);

  for (let hop = 0; hop <= 5; hop++) {
    assertAllowed(url);
    const res = await fetch(url, {
      dispatcher: agent,
      redirect: "manual",
      signal,
      headers: { accept, "user-agent": "Mozilla/5.0 (compatible; Pandora/1.0; +link preview)" },
    });

    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      url = new URL(location, url);
      continue;
    }
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    if (Number(res.headers.get("content-length")) > maxBytes) throw new Error("Too large");

    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body) {
      size += chunk.byteLength;
      if (size > maxBytes) throw new Error("Too large");
      chunks.push(chunk);
    }
    return { url, contentType: res.headers.get("content-type") ?? "", body: Buffer.concat(chunks) };
  }
  throw new Error("Too many redirects");
}

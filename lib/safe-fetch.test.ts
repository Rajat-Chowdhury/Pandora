import { expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { isBlockedIp, safeFetch } = await import("./safe-fetch");

test("blocks private, loopback, link-local and metadata addresses", () => {
  for (const ip of [
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1",
    "0.0.0.0", "::1", "::", "fd12::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "not-an-ip",
  ]) expect(isBlockedIp(ip), ip).toBe(true);
});

test("allows public addresses", () => {
  for (const ip of ["1.1.1.1", "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111"]) expect(isBlockedIp(ip), ip).toBe(false);
});

test("rejects internal targets before any request is made", async () => {
  await expect(safeFetch("http://127.0.0.1/")).rejects.toThrow("Blocked address");
  await expect(safeFetch("http://[::1]/")).rejects.toThrow("Blocked address");
  await expect(safeFetch("http://169.254.169.254/latest/meta-data/")).rejects.toThrow("Blocked address");
  await expect(safeFetch("https://example.com:8080/")).rejects.toThrow("Only default ports");
  await expect(safeFetch("file:///etc/passwd")).rejects.toThrow("Only http(s) URLs");
});

test("rejects hostnames that resolve to internal addresses", async () => {
  await expect(safeFetch("http://localhost/")).rejects.toThrow();
});

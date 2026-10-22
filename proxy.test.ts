import { beforeEach, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const { getClaims } = vi.hoisted(() => ({ getClaims: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth: { getClaims } }) }));
import { proxy } from "./proxy";

beforeEach(() => {
  getClaims.mockResolvedValue({ data: { claims: { sub: "signed-in-user" } } });
});

test("a signed-in session can return to landing, sign-in and signup without an onboarding redirect loop", async () => {
  for (const path of ["/", "/login?next=%2Fapp", "/signup?next=%2Fapp"]) {
    const response = await proxy(new NextRequest(`https://pandora.test${path}`));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  }
});

test("signed-out private routes still require authentication and preserve the destination", async () => {
  getClaims.mockResolvedValue({ data: null });
  for (const path of ["/app?add=https%3A%2F%2Fexample.com", "/app/welcome"]) {
    const response = await proxy(new NextRequest(`https://pandora.test${path}`));
    const destination = new URL(response.headers.get("location")!);
    expect(destination.pathname).toBe("/login");
    expect(destination.searchParams.get("next")).toBe(path);
  }
});

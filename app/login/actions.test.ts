import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({ social: vi.fn(), signOut: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));
vi.mock("@/lib/safe-next", () => import("../../lib/safe-next"));
vi.mock("@/lib/auth", () => ({ auth: { api: { signInSocial: mocks.social, signOut: mocks.signOut } } }));
import { signInWithProvider, signOut } from "./actions";

const form = (fields: Record<string, string>) => { const data = new FormData(); for (const [key, value] of Object.entries(fields)) data.set(key, value); return data; };
beforeEach(() => { vi.clearAllMocks(); mocks.social.mockResolvedValue({ url: "https://auth.example/authorize" }); });

test("OAuth only accepts the approved providers and sanitizes the destination", async () => {
  await expect(signInWithProvider(form({ provider: "untrusted" }))).rejects.toThrow("redirect:/login?error=oauth");
  expect(mocks.social).not.toHaveBeenCalled();
  for (const provider of ["google", "github", "dribbble"]) {
    await expect(signInWithProvider(form({ provider, next: "//evil.example" }))).rejects.toThrow("redirect:https://auth.example/authorize");
    expect(mocks.social.mock.lastCall![0].body).toMatchObject({ provider, callbackURL: "/app" });
  }
});

test("OAuth failure preserves a safe destination and does not pretend to sign in", async () => {
  mocks.social.mockRejectedValue(new Error("Provider unavailable"));
  await expect(signInWithProvider(form({ provider: "github", next: "/app?show=favorites" }))).rejects.toThrow("redirect:/login?error=oauth&next=%2Fapp%3Fshow%3Dfavorites");
});

test("sign-out leaves only after the session has ended", async () => {
  mocks.signOut.mockRejectedValueOnce(new Error("offline"));
  await expect(signOut()).rejects.toThrow("Couldn't sign out");
  mocks.signOut.mockResolvedValue({ success: true });
  await expect(signOut()).rejects.toThrow("redirect:/");
});

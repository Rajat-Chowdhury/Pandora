import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exists: vi.fn(), reset: vi.fn(), verify: vi.fn(), update: vi.fn(), pwned: vi.fn(), oauth: vi.fn(), setCookie: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ origin: "https://pandora.test" }), cookies: async () => ({ set: mocks.setCookie }) }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`); } }));
vi.mock("@/lib/google-oauth", () => ({}));
vi.mock("@/lib/pwned", () => ({ isPwned: mocks.pwned }));
vi.mock("@/lib/safe-next", () => import("../../lib/safe-next"));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => true }));

vi.mock("@/lib/reset-account", () => ({ resetAccountExists: mocks.exists }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { resetPasswordForEmail: mocks.reset, verifyOtp: mocks.verify, updateUser: mocks.update, signInWithOAuth: mocks.oauth } }) }));
import { sendReset, setNewPassword, signInWithProvider, verifyCode } from "./actions";

const form = (fields: Record<string, string>) => { const data = new FormData(); for (const [key, value] of Object.entries(fields)) data.set(key, value); return data; };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.exists.mockResolvedValue(true);
  mocks.reset.mockResolvedValue({ error: null });
  mocks.verify.mockResolvedValue({ error: null });
  mocks.update.mockResolvedValue({ error: null });
  mocks.pwned.mockResolvedValue(false);
  mocks.oauth.mockResolvedValue({ data: { url: "https://auth.example/authorize" }, error: null });
});

test("OAuth only accepts the approved providers and sanitizes the callback destination", async () => {
  await expect(signInWithProvider(form({ provider: "untrusted" }))).rejects.toThrow("redirect:/login?error=oauth");
  expect(mocks.oauth).not.toHaveBeenCalled();
  for (const provider of ["github", "custom:dribbble"]) {
    await expect(signInWithProvider(form({ provider, next: "//evil.example" }))).rejects.toThrow("redirect:https://auth.example/authorize");
    expect(mocks.oauth).toHaveBeenLastCalledWith({ provider, options: { redirectTo: "https://pandora.test/auth/callback?next=%2Fapp", scopes: provider === "github" ? "read:user user:email" : "public" } });
  }
});

test("OAuth failure preserves a safe destination and does not pretend to sign in", async () => {
  mocks.oauth.mockResolvedValue({ data: { url: null }, error: { message: "Provider unavailable" } });
  await expect(signInWithProvider(form({ provider: "github", next: "/app?show=favorites" }))).rejects.toThrow("redirect:/login?error=oauth&next=%2Fapp%3Fshow%3Dfavorites");
});

test("missing accounts and unavailable lookup never send a reset email", async () => {
  mocks.exists.mockResolvedValue(false);
  expect(await sendReset({}, form({ email: "missing@example.test" }))).toMatchObject({ message: expect.stringContaining("No account exists") });
  mocks.exists.mockRejectedValue(new Error("offline"));
  expect(await sendReset({}, form({ email: "a@example.test" }))).not.toHaveProperty("step");
  expect(mocks.reset).not.toHaveBeenCalled();
});
test("only successful delivery advances to the recovery code form", async () => {
  expect(await sendReset({}, form({ email: "A@Example.test" }))).toMatchObject({ step: "verify", email: "a@example.test", type: "recovery" });
  mocks.exists.mockResolvedValue(null); // lookup not configured: still sends
  expect(await sendReset({}, form({ email: "a@example.test" }))).toMatchObject({ step: "verify" });
  mocks.reset.mockResolvedValue({ error: { status: 500 } });
  expect(await sendReset({}, form({ email: "a@example.test" }))).not.toHaveProperty("step");
});
test("valid recovery codes lead to the password form; wrong codes stay on verification", async () => {
  const state = { step: "verify", type: "recovery", email: "a@example.test" } as const;
  mocks.verify.mockResolvedValueOnce({ error: { status: 400 } });
  expect(await verifyCode(state, form({ code: "123456" }))).toMatchObject({ step: "verify", codeError: true, message: expect.stringContaining("didn't work") });
  await expect(verifyCode(state, form({ code: "123456" }))).rejects.toThrow("redirect:/reset/new");
  expect(mocks.verify).toHaveBeenLastCalledWith({ email: state.email, type: "recovery", token: "123456" });
});
test("password confirmation is enforced on the server before saving", async () => {
  expect(await setNewPassword({}, form({ password: "Long-new-password", confirmPassword: "Different-password" }))).toMatchObject({ message: expect.stringContaining("don't match") });
  expect(mocks.update).not.toHaveBeenCalled();
  await expect(setNewPassword({}, form({ password: "Long-new-password", confirmPassword: "Long-new-password" }))).rejects.toThrow("redirect:/app");
  expect(mocks.update).toHaveBeenCalledWith({ password: "Long-new-password" });
});

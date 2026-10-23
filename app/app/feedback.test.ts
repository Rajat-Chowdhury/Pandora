import { beforeEach, expect, test, vi } from "vitest";

const { insert, getClaims, createClient, rateLimit } = vi.hoisted(() => ({
  insert: vi.fn(), getClaims: vi.fn(), createClient: vi.fn(), rateLimit: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("@/lib/rate-limit", () => ({ sharedRateLimit: rateLimit, LIMIT_MESSAGE: "Request limit reached or safety checks unavailable. Please try again shortly." }));
import { submitFeedback } from "./feedback";

beforeEach(() => {
  vi.resetAllMocks();
  createClient.mockResolvedValue({ auth: { getClaims }, from: (table: string) => {
    expect(table).toBe("feedback");
    return { insert };
  } });
  getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  insert.mockResolvedValue({ error: null });
  rateLimit.mockReturnValue(true);
});
function send(message: string) {
  const form = new FormData();
  form.set("message", message);
  form.set("user_id", "forged-user");
  return submitFeedback({}, form);
}

test("rejects blank, oversized and file input before contacting the database", async () => {
  for (const message of ["  ", "x".repeat(2001)]) expect((await send(message)).ok).toBeUndefined();
  const form = new FormData();
  form.set("message", new Blob(["file"]), "feedback.txt");
  expect((await submitFeedback({}, form)).ok).toBeUndefined();
  expect(createClient).not.toHaveBeenCalled();
});
test("requires a verified session and rate limits submissions", async () => {
  getClaims.mockResolvedValueOnce({ data: null });
  expect((await send("Suggestion")).message).toContain("Sign in");
  rateLimit.mockReturnValueOnce(false);
  expect((await send("Suggestion")).message).toContain("try again shortly");
  expect(insert).not.toHaveBeenCalled();
});
test("stores trimmed feedback for the session user, ignoring forged ownership", async () => {
  expect((await send("  Better search please  ")).ok).toBe(true);
  expect(insert).toHaveBeenCalledWith({ user_id: "user-1", message: "Better search please" });
});
test("database errors and network failures never report success", async () => {
  insert.mockResolvedValueOnce({ error: { message: "private details" } });
  expect(await send("Suggestion")).toEqual({ message: "Couldn't save your feedback. Please try again." });
  insert.mockRejectedValueOnce(new Error("Network"));
  expect((await send("Suggestion")).ok).toBeUndefined();
});

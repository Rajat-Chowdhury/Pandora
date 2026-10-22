import { beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({ claims: vi.fn(), upsert: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/avatar", () => import("../../../lib/avatar"));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getClaims: mocks.claims }, from: mocks.from }) }));
import { finishOnboarding, updateProfile } from "./actions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "owner" } } });
  mocks.from.mockReturnValue({ upsert: mocks.upsert });
  mocks.upsert.mockResolvedValue({ error: null });
});
test("profile writes belong to the session and keep collection tags untouched", async () => {
  expect(await updateProfile("  Ada   Lovelace ", "voxel-bot/ada", ["motion", "unknown", "motion"])).toEqual({});
  expect(mocks.from).toHaveBeenCalledExactlyOnceWith("profiles");
  expect(mocks.upsert).toHaveBeenCalledWith({ id: "owner", display_name: "Ada Lovelace", avatar: "voxel-bot/ada", interests: ["motion"] });
});
test("invalid names and avatars never reach the database", async () => {
  for (const [name, avatar] of [[" ", "voxel-art/ada"], ["a".repeat(61), "voxel-art/ada"], ["Ada", "https://other.test/a.svg"]]) expect(await updateProfile(name, avatar, [])).toHaveProperty("error");
  expect(mocks.from).not.toHaveBeenCalled();
});

test("more than five interests are rejected before any writes", async () => {
  const interests = ["motion", "typography", "components", "color", "layout", "icon"];
  expect(await updateProfile("Ada", "voxel-art/ada", interests)).toEqual({ error: "Choose up to 5 interests." });
  expect(await finishOnboarding(interests)).toEqual({ error: "Choose up to 5 interests." });
  expect(mocks.from).not.toHaveBeenCalled();
});
test("signed-out and failed writes return errors", async () => {
  mocks.claims.mockResolvedValueOnce({ data: null });
  expect(await updateProfile("Ada", "voxel-art/ada", [])).toHaveProperty("error");
  expect(mocks.from).not.toHaveBeenCalled();
  mocks.upsert.mockResolvedValueOnce({ error: { message: "unavailable" } });
  expect(await updateProfile("Ada", "voxel-art/ada", [])).toHaveProperty("error");
});

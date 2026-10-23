import { beforeEach, expect, test, vi } from "vitest";
const m = vi.hoisted(() => ({ signedIn: true, rpc: vi.fn(), maybeSingle: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({
  auth: { getClaims: async () => ({ data: m.signedIn ? { claims: { sub: "user" } } : null }) },
  rpc: m.rpc, from: () => ({ select: () => ({ maybeSingle: m.maybeSingle }) }),
}) }));
import { getDiscoveryPreference, setDiscoveryPreference } from "./discovery-actions";
beforeEach(() => { m.signedIn = true; m.rpc.mockReset().mockResolvedValue({ error: null }); m.maybeSingle.mockReset().mockResolvedValue({ data: null }); });
test("participation defaults off and only a signed-in caller can change it", async () => {
  expect(await getDiscoveryPreference()).toEqual({ enabled: false });
  expect(await setDiscoveryPreference(true)).toEqual({});
  expect(m.rpc).toHaveBeenCalledWith("set_discovery_preference", { p_enabled: true });
  m.signedIn = false; m.rpc.mockClear();
  expect(await setDiscoveryPreference(true)).toHaveProperty("error");
  expect(m.rpc).not.toHaveBeenCalled();
});
test("failed/unavailable preferences remain disabled and expose no database details", async () => {
  m.maybeSingle.mockResolvedValue({ error: { message: "private schema detail" } });
  expect(await getDiscoveryPreference()).toEqual({ enabled: false, error: "Community discovery isn't available yet." });
  m.rpc.mockResolvedValue({ error: { message: "private schema detail" } });
  expect(await setDiscoveryPreference(false)).toEqual({ error: "Couldn't update community discovery. Try again." });
});

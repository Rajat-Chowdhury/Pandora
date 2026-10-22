import { afterEach, expect, test, vi } from "vitest";
const m = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/app/app/ai-actions", () => ({ getAiStatus: m.get }));
import { loadAiStatus, readAiStatus, rememberAiStatus } from "./ai-status-cache";

afterEach(() => { vi.restoreAllMocks(); m.get.mockReset(); });
const status = { connected: true as const, status: "ok" as const, shared: { used: 2, limit: 60 }, connections: [] };

test("recent confirmed metadata is account-scoped and expires", () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
  rememberAiStatus("one", status);
  expect(readAiStatus("one")).toEqual(status);
  expect(readAiStatus("another-account")).toBeUndefined();
  clock.mockReturnValue(31_000);
  expect(readAiStatus("one")).toBeUndefined();
});

test("simultaneous views share the pending read and later refreshes get new data", async () => {
  let release!: (value: typeof status) => void;
  m.get.mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
  const first = loadAiStatus("shared"), second = loadAiStatus("shared");
  expect(m.get).toHaveBeenCalledTimes(1);
  release(status);
  expect(await first).toEqual(await second);
  expect(readAiStatus("shared")).toEqual(status);
  const next = { ...status, shared: { used: 3, limit: 60 } };
  m.get.mockResolvedValueOnce(next);
  expect(await loadAiStatus("shared")).toEqual(next);
  expect(m.get).toHaveBeenCalledTimes(2);
});

test("failed reads clear old metadata and allow retry", async () => {
  rememberAiStatus("failure", status);
  m.get.mockRejectedValueOnce(new Error("offline"));
  await expect(loadAiStatus("failure")).rejects.toThrow("offline");
  expect(readAiStatus("failure")).toBeUndefined();
  m.get.mockResolvedValueOnce(status);
  expect(await loadAiStatus("failure")).toEqual(status);
});

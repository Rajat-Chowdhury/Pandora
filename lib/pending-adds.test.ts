import { beforeEach, expect, test, vi } from "vitest";
import { queueAdd, takeQueued } from "./pending-adds";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});

test("links queued offline come back once, without duplicates", () => {
  queueAdd("https://a.dev");
  queueAdd("https://b.dev");
  queueAdd("https://a.dev");
  expect(takeQueued()).toEqual(["https://a.dev", "https://b.dev"]);
  expect(takeQueued()).toEqual([]);
});

test("blocked storage never throws", () => {
  vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } });
  expect(queueAdd("https://a.dev")).toBe(false);
  expect(takeQueued()).toEqual([]);
});

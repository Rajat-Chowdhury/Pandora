import { beforeEach, expect, test, vi } from "vitest";
import { queueAdd, readQueued, acknowledgeAdd } from "./pending-adds";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { get length(){return store.size;}, key:(i:number)=>[...store.keys()][i]??null, getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});

test("links queued offline come back once, without duplicates", () => {
  queueAdd("https://a.dev");
  queueAdd("https://b.dev");
  queueAdd("https://a.dev");
  expect(readQueued()).toEqual(["https://a.dev", "https://b.dev"]);
  acknowledgeAdd("https://a.dev"); acknowledgeAdd("https://b.dev");
  expect(readQueued()).toEqual([]);
});

test("blocked storage never throws", () => {
  vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } });
  expect(queueAdd("https://a.dev")).toBe(false);
  expect(readQueued()).toEqual([]);
});

test("offline adds cannot cross accounts",()=>{queueAdd("https://private.test","a");expect(readQueued("b")).toEqual([]);expect(readQueued("a")).toEqual(["https://private.test"]);});

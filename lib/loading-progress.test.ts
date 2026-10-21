import { afterEach, expect, test, vi } from "vitest";
import { beginLoading, endLoading } from "./loading-progress";

afterEach(() => vi.useRealTimers());
test("overlapping and adjacent phases share progress; a later operation starts fresh", () => {
  vi.useFakeTimers();
  vi.setSystemTime(10000);
  expect(beginLoading()).toBe(0);
  vi.advanceTimersByTime(1000);
  expect(beginLoading()).toBe(1000);
  endLoading();
  endLoading();
  vi.advanceTimersByTime(500);
  expect(beginLoading()).toBe(1500);
  endLoading();
  vi.advanceTimersByTime(750);
  expect(beginLoading()).toBe(0);
  endLoading();
  vi.advanceTimersByTime(750);
});

import { afterEach, expect, test, vi } from "vitest";
import { deferDelete, DELETE_UNDO_MS } from "./deferred-delete";

afterEach(() => vi.useRealTimers());

test("Undo cancels deletion before any data is destroyed", () => {
  vi.useFakeTimers();
  const commit = vi.fn();
  const undo = deferDelete(commit);
  vi.advanceTimersByTime(DELETE_UNDO_MS - 1);
  expect(commit).not.toHaveBeenCalled();
  expect(undo()).toBe(true);
  vi.advanceTimersByTime(DELETE_UNDO_MS);
  expect(commit).not.toHaveBeenCalled();
  expect(undo()).toBe(false);
});

test("Deletion commits once after the Undo window", () => {
  vi.useFakeTimers();
  const commit = vi.fn();
  const undo = deferDelete(commit);
  vi.advanceTimersByTime(DELETE_UNDO_MS);
  expect(commit).toHaveBeenCalledTimes(1);
  expect(undo()).toBe(false);
});

import { afterEach, expect, test, vi } from "vitest";
const { toast } = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock("sonner", () => ({ toast: { info: toast } }));
import { announceAiResult, showManualTagHint } from "./ai-notice";
afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); });
test("saved-without-AI help explains both retagging paths", () => {
  showManualTagHint();
  expect(toast).toHaveBeenCalledWith("Saved without AI tagging", expect.objectContaining({ description: expect.stringContaining("More → Retag with AI") }));
  expect(toast.mock.calls[0][1].description).toContain("click its tags");
});
test("AI results refresh usage and only successful manual saves show retag help", () => {
  const dispatchEvent = vi.fn(); vi.stubGlobal("window", { dispatchEvent });
  announceAiResult({ aiError: { reason: "quota" } });
  announceAiResult({ added: [], aiDown: "unavailable" });
  expect(toast).not.toHaveBeenCalled();
  announceAiResult({ added: [{ id: "saved" }], aiDown: "unavailable" });
  expect(toast).toHaveBeenCalledTimes(1);
  expect(dispatchEvent).toHaveBeenCalledTimes(3);
  expect(dispatchEvent.mock.calls[0][0].type).toBe("pandora:ai-status");
});

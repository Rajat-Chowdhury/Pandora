import { expect, test } from "vitest";
import { chooseWorkspaceMessage, DAY, type MessageState } from "./workspace-messages";

const now = Date.parse("2026-10-25T12:00:00Z");
const state: MessageState = { visits: 3, created_at: new Date(now - 8 * DAY).toISOString(), visit_started_at: new Date(now).toISOString(), last_prompt_at: null, last_prompt_kind: null, share_next_at: null, share_done_at: null, claimed: false };
const device = { installed: false, nextAt: 0 };
test("install needs value and a return visit, takes priority, and respects device snooze", () => {
  expect(chooseWorkspaceMessage(state, device, 3, true, now)).toBe("install");
  expect(chooseWorkspaceMessage({ ...state, visits: 1 }, device, 10, true, now)).toBeNull();
  expect(chooseWorkspaceMessage(state, device, 2, true, now)).toBeNull();
  expect(chooseWorkspaceMessage(state, { ...device, nextAt: now + DAY }, 10, true, now)).toBe("share");
  expect(chooseWorkspaceMessage(state, { ...device, installed: true }, 3, true, now)).toBeNull();
});
test("share requires seven days, ten links, three visits and stops after opening Share", () => {
  expect(chooseWorkspaceMessage(state, device, 10, false, now)).toBe("share");
  for (const patch of [{ visits: 2 }, { created_at: new Date(now - 6 * DAY).toISOString() }, { share_done_at: new Date(now).toISOString() }, { share_next_at: new Date(now + DAY).toISOString() }]) {
    expect(chooseWorkspaceMessage({ ...state, ...patch }, device, 10, false, now)).toBeNull();
  }
  expect(chooseWorkspaceMessage(state, device, 9, false, now)).toBeNull();
});
test("one card per visit and fourteen days between different cards, including exact boundaries", () => {
  expect(chooseWorkspaceMessage({ ...state, last_prompt_kind: "share", last_prompt_at: state.visit_started_at }, device, 10, true, now)).toBeNull();
  expect(chooseWorkspaceMessage({ ...state, last_prompt_kind: "share", last_prompt_at: new Date(now - 13 * DAY).toISOString(), share_done_at: state.created_at }, device, 10, true, now)).toBeNull();
  expect(chooseWorkspaceMessage({ ...state, last_prompt_kind: "share", last_prompt_at: new Date(now - 14 * DAY).toISOString() }, device, 10, true, now)).toBe("install");
  expect(chooseWorkspaceMessage(state, { ...device, nextAt: now }, 3, true, now)).toBe("install");
});

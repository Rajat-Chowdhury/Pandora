export const DAY = 86_400_000;
export type MessageKind = "install" | "share";
export type MessageState = {
  visits: number; created_at: string; visit_started_at: string | null;
  last_prompt_at: string | null; last_prompt_kind: string | null;
  share_next_at: string | null; share_done_at: string | null; claimed: boolean;
};
export type DeviceMessageState = { installed: boolean; nextAt: number };

export function chooseWorkspaceMessage(state: MessageState, device: DeviceMessageState, count: number, canInstall: boolean, now: number): MessageKind | null {
  if (!state.visit_started_at) return null;
  const last = state.last_prompt_at ? Date.parse(state.last_prompt_at) : 0;
  if (last >= Date.parse(state.visit_started_at)) return null;
  const spaced = (kind: MessageKind) => !last || state.last_prompt_kind === kind || now - last >= 14 * DAY;
  if (canInstall && !device.installed && device.nextAt <= now && count >= 3 && state.visits >= 2 && spaced("install")) return "install";
  if (count >= 10 && state.visits >= 3 && now - Date.parse(state.created_at) >= 7 * DAY && !state.share_done_at && (!state.share_next_at || Date.parse(state.share_next_at) <= now) && spaced("share")) return "share";
  return null;
}

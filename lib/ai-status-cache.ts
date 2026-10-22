"use client";

import { getAiStatus, type AiStatus } from "@/app/app/ai-actions";

// Display metadata only, scoped to the account and kept in this tab for 30 seconds.
const cached = new Map<string, { status: AiStatus; at: number }>();
const pending = new Map<string, Promise<AiStatus>>();
export function rememberAiStatus(account: string, status: AiStatus) {
  cached.set(account, { status, at: Date.now() });
}
export function readAiStatus(account: string) {
  const entry = cached.get(account);
  return entry && Date.now() - entry.at < 30_000 ? entry.status : undefined;
}
export function loadAiStatus(account: string): Promise<AiStatus> {
  const existing = pending.get(account);
  if (existing) return existing;
  const request = getAiStatus().then(status => { rememberAiStatus(account, status); return status; })
    .catch(error => { cached.delete(account); throw error; }).finally(() => pending.delete(account));
  pending.set(account, request);
  return request;
}

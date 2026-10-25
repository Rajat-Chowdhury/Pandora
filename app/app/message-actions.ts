"use server";

import { createClient } from "@/lib/supabase/server";
import type { MessageKind, MessageState } from "@/lib/workspace-messages";

export async function workspaceMessage(event: "visit" | "show" | "dismiss" | "shared", kind?: MessageKind): Promise<MessageState | null> {
  if (!["visit", "show", "dismiss", "shared"].includes(event) || (kind !== undefined && kind !== "share" && kind !== "install")) return null;
  try {
    const db = await createClient();
    const { data: auth } = await db.auth.getClaims();
    if (!auth?.claims.sub) return null;
    const { data, error } = await db.rpc("workspace_message", { p_event: event, p_kind: kind }).abortSignal(AbortSignal.timeout(3000));
    // Missing migration, offline or unavailable storage must keep the canvas quiet.
    return error ? null : data?.[0] ?? null;
  } catch { return null; }
}

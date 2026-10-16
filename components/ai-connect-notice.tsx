"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

const NOTICE = {
  connected: () => toast.success("AI connected. You can change the model in Settings."),
  failed: () => toast.error("Couldn't connect your AI. Try again from Settings."),
  cancelled: () => toast("AI connection cancelled. Tagging stays manual."),
} as const;

/** Shows the result of the OpenRouter round-trip (/ai/callback → /app?ai=…) once, then cleans the URL. */
export function AiConnectNotice({ result }: { result?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!result || !(result in NOTICE)) return;
    NOTICE[result as keyof typeof NOTICE]();
    router.replace("/app", { scroll: false });
  }, [result, router]);
  return null;
}

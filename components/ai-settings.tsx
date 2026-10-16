"use client";

import { Sparkles } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { connectWithKey, disconnectAi, getAiStatus, listAiModels, setAiModel, testAi, type AiStatus } from "@/app/app/ai-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const LABEL = { openrouter: "OpenRouter", gemini: "Gemini", openai: "OpenAI", anthropic: "Anthropic" } as const;
const selectClass = "h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm";

/** Settings → AI: connect your own AI (D-64), see whether it's working, or stay manual (D-69). */
export function AiSettings() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [provider, setProvider] = useState<"gemini" | "openai" | "anthropic">("gemini");
  const [key, setKey] = useState("");
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, start] = useTransition();

  const refresh = () => getAiStatus().then(setStatus);
  useEffect(() => {
    getAiStatus().then(setStatus);
  }, []);

  const act = (fn: () => Promise<{ error: string } | object>, success: string) =>
    start(async () => {
      const res = await fn();
      setMessage("error" in res ? { text: res.error, error: true } : { text: success });
      await refresh();
    });

  if (!status) return <p role="status" className="rounded-lg border p-4 text-sm text-muted-foreground">Checking your AI connection…</p>;

  return (
    <section aria-labelledby="ai-settings" className="space-y-3 rounded-lg border p-4">
      <h3 id="ai-settings" className="flex items-center gap-3 font-sans text-sm">
        <Sparkles aria-hidden="true" className="size-4 text-muted-foreground" />
        AI tagging and search
      </h3>

      {status.connected ? (
        <>
          <p className="flex items-center gap-2 text-sm">
            <span aria-hidden="true" className={`size-2 rounded-full ${status.status === "ok" ? "bg-foreground" : "bg-destructive"}`} />
            {LABEL[status.provider]} · {status.status === "ok" ? "Working" : "Not working"}
            {status.keyHint && <span className="text-muted-foreground">· key ••••{status.keyHint}</span>}
          </p>
          {status.status === "error" && status.lastError && <p className="text-xs text-destructive">{status.lastError}</p>}

          <label className="block space-y-1 text-xs text-muted-foreground">
            <span>Model (you pay your provider for each use)</span>
            {models.length ? (
              <select className={selectClass} value={status.model ?? ""} onChange={(e) => act(() => setAiModel(e.target.value), "Model changed.")} disabled={busy}>
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <span className="flex items-center justify-between gap-2 text-sm text-foreground">
                <span className="truncate">{status.model}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    start(async () => {
                      const res = await listAiModels();
                      if (Array.isArray(res)) setModels(res);
                      else setMessage({ text: res.error, error: true });
                    })
                  }
                >
                  Change
                </Button>
              </span>
            )}
          </label>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={busy} onClick={() => act(testAi, "Your AI answered. It's working.")}>
              Test
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => act(disconnectAi, "Disconnected. Tagging and search are manual again.")}>
              Disconnect
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-xs leading-5 text-muted-foreground">
            Not connected. Tagging and search stay manual. Pandora never pays for AI or charges you: connect your own and you choose what it costs.
          </p>
          <Button asChild className="w-full">
            <a href="/ai/connect">Connect with OpenRouter</a>
          </Button>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              act(async () => {
                const res = await connectWithKey(provider, key);
                if (!("error" in res)) {
                  setKey("");
                  setModels(res.models);
                }
                return res;
              }, "Connected. Your key is stored encrypted.");
            }}
          >
            <p className="text-xs text-muted-foreground">Or use your own key</p>
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="ai-provider">Provider</label>
              <select id="ai-provider" className={cn(selectClass, "w-32 shrink-0")} value={provider} onChange={(e) => setProvider(e.target.value as typeof provider)}>
                <option value="gemini">Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
              </select>
              <label className="sr-only" htmlFor="ai-key">API key</label>
              <Input id="ai-key" type="password" autoComplete="off" spellCheck={false} placeholder="API key" value={key} onChange={(e) => setKey(e.target.value)} className="h-9" />
            </div>
            <Button type="submit" variant="outline" size="sm" className="w-full" disabled={busy || !key.trim()}>
              {busy ? "Checking key…" : "Save key"}
            </Button>
          </form>
        </>
      )}

      <p role="status" aria-live="polite" className={`min-h-4 text-xs ${message?.error ? "text-destructive" : "text-muted-foreground"}`}>
        {message?.text}
      </p>
    </section>
  );
}

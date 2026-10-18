"use client";

import { Sparkles } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { connectWithKey, disconnectAi, getAiStatus, listAiModels, setAiModel, testAi, type AiStatus } from "@/app/app/ai-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const LABEL = { openrouter: "OpenRouter", gemini: "Gemini", openai: "OpenAI", anthropic: "Anthropic" } as const;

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

  if (!status) return <section aria-busy="true" className="min-h-96 rounded-lg border p-4 sm:min-h-80"><p role="status" className="text-sm text-muted-foreground">Checking your AI connection…</p></section>;

  return (
    <section aria-labelledby="ai-settings" className="min-h-96 space-y-3 rounded-lg border p-4 sm:min-h-80">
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

          <div className="space-y-1 text-xs text-muted-foreground">
            <label htmlFor="ai-model">Model (you pay your provider for each use)</label>
            {models.length ? (
              <Select value={status.model ?? undefined} onValueChange={(value) => act(() => setAiModel(value), "Model changed.")} disabled={busy}>
                <SelectTrigger id="ai-model" className="data-[size=default]:h-9 w-full text-foreground"><SelectValue placeholder="Choose a model" /></SelectTrigger>
                <SelectContent position="popper">{models.map((model) => <SelectItem key={model} value={model}>{model}</SelectItem>)}</SelectContent>
              </Select>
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
          </div>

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
              <Select value={provider} onValueChange={(value) => setProvider(value as typeof provider)} disabled={busy}>
                <SelectTrigger id="ai-provider" className="data-[size=default]:h-9 w-32 shrink-0"><SelectValue /></SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="gemini">Gemini</SelectItem>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="anthropic">Anthropic</SelectItem>
                </SelectContent>
              </Select>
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

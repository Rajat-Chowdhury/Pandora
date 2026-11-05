"use client";
import { TooltipHint } from "@/components/ui/tooltip";

import { ChevronRight, Plus, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { connectWithKey, disconnectAi, getAiStatus, listAiModels, selectAi, setAiModel, testAi, type AiConnection, type AiStatus } from "@/app/app/ai-actions";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Breathe } from "@/components/ui/breathe";
import { aiAllowance } from "@/lib/ai-usage";
import { activeOwnAi } from "@/components/own-ai-active";
import { AiProviderIcon } from "@/components/ai-provider-icon";
import { loadAiStatus, readAiStatus, rememberAiStatus } from "@/lib/ai-status-cache";
import { AiUsageSkeleton } from "@/components/ai-usage-skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const LABEL = { openrouter: "OpenRouter", gemini: "Gemini", openai: "OpenAI", anthropic: "Anthropic", groq: "Groq" } as const;
const PROVIDERS = ["gemini", "openai", "anthropic", "groq", "openrouter"] as const;

function ConnectionCard({ provider, disabled, selected, status, onSelect, children }: { provider: keyof typeof LABEL; disabled: boolean; selected: boolean; status: ReactNode; onSelect: () => void; children: ReactNode }) {
  return <li aria-label={LABEL[provider] + " connection"} className="relative min-w-0 space-y-3 rounded-xl border bg-surface p-3" style={{ borderColor: selected ? "var(--color-brand-blue)" : undefined }}>
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium"><input type="radio" name="active-ai" checked={selected} disabled={disabled} onChange={onSelect} className="size-4 accent-foreground" /><AiProviderIcon provider={provider} />{LABEL[provider]}</label>
      {status}
    </div>{children}
  </li>;
}

/** Settings → AI: explicitly select one service; keys stay in server actions. */
export function AiSettings({ account }: { account: string }) {
  const [status, setStatus] = useState<AiStatus | null>(() => readAiStatus(account) ?? null);
  const [checking, setChecking] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [models, setModels] = useState<Partial<Record<keyof typeof LABEL, string[]>>>({});
  const [loadingModels, setLoadingModels] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [provider, setProvider] = useState<(typeof PROVIDERS)[number]>("gemini");
  const [key, setKey] = useState("");
  const [message, setMessage] = useState<{ text: string; error?: boolean; provider?: AiConnection["provider"] } | null>(null);
  const [testing, setTesting] = useState<AiConnection["provider"] | null>(null);
  const [busy, start] = useTransition();
  const advanced = useRef<HTMLDetailsElement>(null);

  const refresh = () => getAiStatus().then((next) => { rememberAiStatus(account, next); setStatus(next); });
  useEffect(() => {
    let current = true;
    loadAiStatus(account).then((next) => {
      if (!current) return;
      rememberAiStatus(account, next);
      setStatus(next);
    }).catch(() => {
      if (!current) return;
      setLoadFailed(true);
      setMessage({ text: "Couldn't load your connections. Reopen Settings to try again.", error: true });
    }).finally(() => { if (current) setChecking(false); });
    return () => { current = false; };
  }, [account]);

  const act = (fn: () => Promise<{ error: string } | object>) =>
    start(async () => {
      try {
        const res = await fn();
        setMessage("error" in res ? { text: res.error, error: true } : null);
        await refresh();
        window.dispatchEvent(new Event("pandora:ai-status"));
      } catch {
        setMessage({ text: "Couldn't reach Pandora. Try again.", error: true });
      }
    });

  const choose = (provider: AiConnection["provider"] | "pandora") => {
    if (!status?.connected) return;
    const previous = status;
    setStatus({ ...status, selected: provider });
    act(async () => {
      const result = await selectAi(provider).catch(() => ({ error: "Couldn't select this AI. Try again." }));
      // A toast, not the inline message: Settings may already be closed with Apply (D-428).
      if ("error" in result) { setStatus(previous); toast.error(result.error); }
      return {};
    });
  };

  // Show the new model at once (D-428); put the old one back if saving it fails.
  const chooseModel = (provider: AiConnection["provider"], model: string) => {
    if (!status?.connected) return;
    const previous = status;
    setStatus({ ...status, connections: status.connections.map((c) => (c.provider === provider ? { ...c, model } : c)) });
    act(async () => {
      const result = await setAiModel(provider, model).catch(() => ({ error: "Couldn't switch the model. Try again." }));
      if ("error" in result) { setStatus(previous); toast.error(result.error); }
      return {};
    });
  };

  async function loadModels(connection: AiConnection) {
    if (models[connection.provider] || loadingModels) return;
    setLoadingModels(connection.provider);
    try {
      const res = await listAiModels(connection.provider);
      if (Array.isArray(res)) setModels((current) => ({ ...current, [connection.provider]: res }));
      else setMessage({ text: res.error, error: true });
    } catch {
      setMessage({ text: "Couldn't load models. Open the dropdown to try again.", error: true });
    } finally {
      setLoadingModels(null);
    }
  }

  const connections = status?.connected ? status.connections : [];
  const shared = status?.shared ?? null;
  const allowance = aiAllowance(shared);
  const active = activeOwnAi(status); // your own key answers first (D-323)
  const unused = PROVIDERS.filter((p) => !connections.some((c) => c.provider === p));
  const addable = unused.includes(provider) ? provider : unused[0];
  const selected = status?.connected ? status.selected ?? connections[0]?.provider ?? "pandora" : "pandora";
  useEffect(() => { if (selected !== "pandora" && advanced.current) advanced.current.open = true; }, [selected]);

  return (
    <section aria-labelledby="ai-settings" aria-busy={!status && checking} className="space-y-4">
      <h3 id="ai-settings" className="flex items-center gap-2 font-sans text-sm"><Sparkles aria-hidden className="size-4 text-ink-muted" />AI tagging and search</h3>
      {/* Pandora AI (D-279): free shared AI, nothing to connect. */}
      <div className="space-y-3 rounded-xl border bg-surface p-4" style={{ borderColor: selected === "pandora" ? "var(--color-brand-blue)" : undefined }}>
        <div className="flex items-center justify-between gap-2"><label className="flex cursor-pointer items-center gap-2 text-sm"><input type="radio" name="active-ai" checked={selected === "pandora"} disabled={busy || checking || loadFailed} onChange={() => choose("pandora")} className="size-4 accent-foreground" /><span aria-hidden className="brand-icon size-5" />Pandora AI</label><span className="inline-flex items-center gap-1.5 rounded-full border bg-subtle px-2 py-0.5 text-[11px]">{checking && !allowance && <Breathe size={12} />}{allowance ? active ? "On standby" : allowance.remaining > 0 ? "Included, free" : "Used up today" : checking ? "Checking" : "Unavailable"}</span></div>
        {!status && checking ? <AiUsageSkeleton description={false} /> : <><p role="status" className="text-sm font-medium tabular-nums">{allowance ? `${allowance.remaining} of ${allowance.limit} uses left today` : "Usage unavailable right now."}</p>
        <div role={allowance ? "meter" : undefined} aria-label={allowance ? "Pandora AI remaining usage" : undefined} aria-valuemin={allowance ? 0 : undefined} aria-valuemax={allowance?.limit} aria-valuenow={allowance?.remaining} className="h-1.5 overflow-hidden rounded-full bg-subtle"><div className="h-full" style={{ width: (allowance?.fraction ?? 0) * 100 + "%", background: "var(--brand-gradient)" }} /></div></>}
        <p className="text-xs leading-5 text-ink-muted">AI tags and searches are included. Your allowance resets daily; manual tags and local search always stay available.</p>
      </div>
      <details ref={advanced} className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm text-ink-muted hover:text-ink focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-ink [&::-webkit-details-marker]:hidden"><ChevronRight aria-hidden className="size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />Advanced: use your own AI key</summary>
      <div className="mt-3 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-5 text-ink-muted">
          Choose one AI to use. If it runs out or stops responding, select another here or continue manually. Each provider bills its own use.
        </p>
        {addable && !adding && <Button variant="outline" size="sm" disabled={busy || checking || loadFailed} onClick={() => { setMessage(null); setAdding(true); }}><Plus aria-hidden />Add new</Button>}
      </div>
      {!checking && !loadFailed && !connections.length && !shared && <p className="text-xs text-ink-muted">No AI connected. Add your own provider, or keep using Pandora manually.</p>}
      {(connections.length > 0 || adding) && <ol aria-label="AI connections" aria-busy={checking} className="space-y-2">
        {connections.map((c) => (
          <ConnectionCard key={c.provider} provider={c.provider} disabled={busy || checking || loadFailed} selected={selected === c.provider} onSelect={() => choose(c.provider)} status={
            <TooltipHint content={c.status === "error" && !checking && !loadFailed ? c.lastError ?? undefined : undefined}><span  className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] ${checking || loadFailed || c.status === "ok" ? "bg-subtle text-ink" : "border-danger/30 bg-danger/10 text-danger"}`}>{checking ? <><Breathe size={12} />Connecting</> : loadFailed ? "Not checked" : c.status === "ok" ? selected === c.provider ? "Selected" : "Ready" : /credit|quota/i.test(c.lastError ?? "") ? "Out of credits" : /rate.?limit/i.test(c.lastError ?? "") ? "Rate limited" : "Not working"}</span></TooltipHint>
          }>
            {c.keyHint && <p className="text-xs text-ink-muted">Key ••••{c.keyHint}</p>}
            <div>
              <label htmlFor={`ai-model-${c.provider}`} className="sr-only">{LABEL[c.provider]} model</label>
              <Select value={c.model ?? undefined} onOpenChange={(open) => { if (open) void loadModels(c); }} onValueChange={(value) => chooseModel(c.provider, value)} disabled={busy || checking}>
                <SelectTrigger id={`ai-model-${c.provider}`} className="data-[size=default]:h-9 w-full min-w-0 text-sm"><SelectValue placeholder="Choose a model">{c.model}</SelectValue></SelectTrigger>
                <SelectContent position="popper">
                  {(models[c.provider] ?? []).map((model) => <SelectItem key={model} value={model}>{model}</SelectItem>)}
                  {loadingModels === c.provider && <p role="status" className="flex items-center gap-2 px-2 py-1.5 text-xs text-ink-muted"><Breathe size={16} />Loading models…</p>}
                  {models[c.provider]?.length === 0 && <p className="px-2 py-1.5 text-xs text-ink-muted">No current stable models available for this key.</p>}
                </SelectContent>
              </Select>
              <p className="mt-2 text-xs text-ink-muted">Current stable models only. Your provider’s usage limits still apply.</p>
              {c.model && models[c.provider] && !models[c.provider]!.includes(c.model) && <p className="mt-2 text-xs text-ink-muted">Your saved model is outside the current stable list. Choose a replacement above; it hasn’t been switched automatically.</p>}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={busy || checking} aria-label={`Test ${LABEL[c.provider]}`} onClick={() => start(async () => {
                setTesting(c.provider); setMessage(null);
                try {
                  const res = await testAi(c.provider);
                  setMessage({ provider: c.provider, text: "error" in res ? "Test failed. Check this connection's status." : "Connection works.", error: "error" in res });
                  await refresh();
                } catch {
                  setMessage({ provider: c.provider, text: "Couldn't reach Pandora. Try again.", error: true });
                } finally { setTesting(null); }
              })}>Test</Button>
              {(testing === c.provider || message?.provider === c.provider) && <p role="status" aria-label={`${LABEL[c.provider]} test result`} className={`min-w-0 flex-1 text-xs ${message?.error && !testing ? "text-danger" : "text-ink-muted"}`}>{testing === c.provider ? <span className="flex items-center gap-2"><Breathe size={12} />Testing…</span> : message?.text}</p>}
              <div className="ml-auto flex gap-1">
                <Button variant="ghost" size="icon-sm" disabled={busy || checking} aria-label={`Remove ${LABEL[c.provider]}`} title={`Remove ${LABEL[c.provider]}`} onClick={() => act(() => disconnectAi(c.provider))}><Trash2 aria-hidden /></Button>
              </div>
            </div>
          </ConnectionCard>
        ))}
        {adding && addable && <li className="relative rounded-xl border p-3">
          <form aria-label="Add AI connection" className="space-y-3" onSubmit={(event) => {
            event.preventDefault();
            act(async () => {
              const res = await connectWithKey(addable, key);
              if (!("error" in res)) { setModels((current) => ({ ...current, [addable]: res.models })); setKey(""); setAdding(false); }
              return res;
            });
          }}>
            <h4 className="text-sm">New connection</h4>
            <div className="space-y-1.5">
              <label htmlFor="ai-provider" className="text-xs text-ink-muted">Provider</label>
              <Select value={addable} onValueChange={(value) => { setProvider(value as typeof provider); setKey(""); }} disabled={busy}>
                <SelectTrigger autoFocus id="ai-provider" className="data-[size=default]:h-9 w-full"><SelectValue /></SelectTrigger>
                <SelectContent position="popper">{unused.map((p) => <SelectItem key={p} value={p}>{LABEL[p]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ai-key" className="text-xs text-ink-muted">API key</label>
              <Input id="ai-key" type="password" autoComplete="off" spellCheck={false} maxLength={500} placeholder="API key" value={key} onChange={(event) => setKey(event.target.value)} disabled={busy} className="h-9" />
            </div>
            {addable === "groq" && <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" className="block text-xs text-ink-muted underline underline-offset-2">Get a Groq key</a>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setKey(""); setAdding(false); setMessage(null); }}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || !key.trim()}>{busy ? "Checking key…" : "Save"}</Button>
            </div>
          </form>
        </li>}
      </ol>}
      </div>
      </details>
      {!testing && !message?.provider && (busy || message) && <p role="status" aria-label="AI connection update" aria-live="polite" className={`flex items-center gap-2 text-xs ${message?.error && !busy ? "text-danger" : "text-ink-muted"}`}>{busy ? <><Breathe size={16} />Updating connection…</> : message?.text}</p>}
    </section>
  );
}

"use client";

import { ChevronRight, GripVertical, Plus, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { closestCenter, DndContext, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { connectWithKey, disconnectAi, getAiStatus, listAiModels, reorderAiConnections, setAiModel, testAi, type AiConnection, type AiStatus } from "@/app/app/ai-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Breathe } from "@/components/ui/breathe";
import { aiAllowance } from "@/lib/ai-usage";
import { activeOwnAi, OwnAiActive } from "@/components/own-ai-active";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const LABEL = { openrouter: "OpenRouter", gemini: "Gemini", openai: "OpenAI", anthropic: "Anthropic", groq: "Groq" } as const;
const PROVIDERS = ["gemini", "openai", "anthropic", "groq", "openrouter"] as const;
// Remember display metadata for this tab, scoped to the account. Never store API keys.
const remembered = new Map<string, AiStatus>();

function ConnectionCard({ provider, disabled, status, onMove, children }: { provider: keyof typeof LABEL; disabled: boolean; status: ReactNode; onMove: (step: number) => void; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: provider, disabled });
  return <li ref={setNodeRef} aria-label={`${LABEL[provider]} connection`} className="relative min-w-0 space-y-3 rounded-xl border bg-card p-3 transition-colors hover:border-foreground/25" style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 1 : undefined, opacity: isDragging ? 0.85 : 1 }}>
    <div className="flex flex-wrap items-center gap-2">
      <Button ref={setActivatorNodeRef} {...attributes} {...listeners} type="button" variant="ghost" size="icon-sm" aria-label={`Reorder ${LABEL[provider]}`} aria-describedby="ai-priority-hint" aria-pressed={undefined} title="Drag to change priority, or use Up and Down arrow keys" disabled={disabled} style={{ touchAction: "none" }} className="cursor-grab text-muted-foreground active:cursor-grabbing" onKeyDown={(event) => { if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); event.stopPropagation(); onMove(event.key === "ArrowUp" ? -1 : 1); } }}><GripVertical aria-hidden /></Button>
      <span className="text-sm font-medium">{LABEL[provider]}</span>
      {status}
    </div>
    {children}
  </li>;
}

/** Settings → AI: your connections in fallback order; keys stay in server actions. */
export function AiSettings({ account }: { account: string }) {
  const [status, setStatus] = useState<AiStatus | null>(() => remembered.get(account) ?? null);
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
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }));

  const refresh = () => getAiStatus().then((next) => { remembered.set(account, next); setStatus(next); });
  useEffect(() => {
    let current = true;
    getAiStatus().then((next) => {
      if (!current) return;
      remembered.set(account, next);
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
      } catch {
        setMessage({ text: "Couldn't reach Pandora. Try again.", error: true });
      }
    });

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
  function reorder(provider: string, to: number) {
    if (!status?.connected || busy || checking) return;
    const from = connections.findIndex((c) => c.provider === provider);
    if (from < 0 || to < 0 || to >= connections.length || from === to) return;
    const previous = status, next = arrayMove(connections, from, to);
    setStatus({ ...status, connections: next });
    setMessage(null);
    start(async () => {
      try {
        const res = await reorderAiConnections(next.map((c) => c.provider));
        if ("error" in res) { setStatus(previous); setMessage({ text: res.error, error: true }); }
        else await refresh();
      } catch {
        setStatus(previous);
        setMessage({ text: "Couldn't save the order. Try again.", error: true });
      }
    });
  }

  return (
    <section aria-labelledby="ai-settings" className="space-y-4 rounded-xl border p-4">
      <h3 id="ai-settings" className="flex items-center gap-2 font-sans text-sm"><Sparkles aria-hidden className="size-4 text-muted-foreground" />AI tagging and search</h3>
      {/* Pandora AI (D-279): free shared AI, nothing to connect. */}
      <div className="space-y-3 rounded-xl border bg-card p-4" style={{ borderColor: "var(--workspace-blue)" }}>
        <div className="flex items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm"><span aria-hidden className="brand-icon size-5" />Pandora AI</p><span className="inline-flex items-center gap-1.5 rounded-full border bg-muted px-2 py-0.5 text-[11px]">{checking && !allowance && <Breathe size={12} />}{allowance ? active ? "On standby" : allowance.remaining > 0 ? "Included, free" : "Used up today" : checking ? "Checking" : "Unavailable"}</span></div>
        {active && <OwnAiActive provider={active.provider} />}
        <p role="status" className="text-sm font-medium tabular-nums">{allowance ? `${allowance.remaining} of ${allowance.limit} uses left today` : checking ? "Checking your AI connection…" : "Usage unavailable right now."}</p>
        <div role={allowance ? "meter" : undefined} aria-label={allowance ? "Pandora AI remaining usage" : undefined} aria-valuemin={allowance ? 0 : undefined} aria-valuemax={allowance?.limit} aria-valuenow={allowance?.remaining} className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full" style={{ width: (allowance?.fraction ?? 0) * 100 + "%", background: "var(--brand-gradient)" }} /></div>
        <p className="text-xs leading-5 text-muted-foreground">AI tags and searches are included. Your allowance resets daily; manual tags and local search always stay available.</p>
      </div>
      <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"><ChevronRight aria-hidden className="size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />Advanced: use your own AI key</summary>
      <div className="mt-3 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-5 text-muted-foreground">
          {shared ? "Optional. Your own keys are tried first, in this order, and don't count towards today's Pandora AI. Each provider bills its own use." : "Pandora tries these in order. If one runs out of quota, the next takes over. Each provider bills its own use."}
        </p>
        {addable && !adding && <Button variant="outline" size="sm" disabled={busy || checking || loadFailed} onClick={() => { setMessage(null); setAdding(true); }}><Plus aria-hidden />Add new</Button>}
      </div>
      {!checking && !loadFailed && !connections.length && !shared && <p className="text-xs text-muted-foreground">No AI connected. Add your own provider, or keep using Pandora manually.</p>}
      <p id="ai-priority-hint" className="sr-only">Drag the handle to change priority, or focus it and use the Up and Down arrow keys.</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => { if (over) reorder(String(active.id), connections.findIndex((c) => c.provider === over.id)); }}>
      <SortableContext items={connections.map((c) => c.provider)} strategy={verticalListSortingStrategy}>
      <ol aria-label="AI connections" aria-busy={checking} className="space-y-2">
        {connections.map((c, index) => (
          <ConnectionCard key={c.provider} provider={c.provider} disabled={busy || checking} onMove={(step) => reorder(c.provider, index + step)} status={
            <span title={c.status === "error" && !checking && !loadFailed ? c.lastError ?? undefined : undefined} className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] ${checking || loadFailed || c.status === "ok" ? "bg-muted text-foreground" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>{checking ? <><Breathe size={12} />Connecting</> : loadFailed ? "Not checked" : c.status === "ok" ? "Active" : /credit|quota/i.test(c.lastError ?? "") ? "Out of credits" : /rate.?limit/i.test(c.lastError ?? "") ? "Rate limited" : "Not working"}</span>
          }>
            {c.keyHint && <p className="text-xs text-muted-foreground">Key ••••{c.keyHint}</p>}
            <div>
              <label htmlFor={`ai-model-${c.provider}`} className="sr-only">{LABEL[c.provider]} model</label>
              <Select value={c.model ?? undefined} onOpenChange={(open) => { if (open) void loadModels(c); }} onValueChange={(value) => act(() => setAiModel(c.provider, value))} disabled={busy || checking}>
                <SelectTrigger id={`ai-model-${c.provider}`} className="data-[size=default]:h-9 w-full min-w-0 text-sm"><SelectValue placeholder="Choose a model" /></SelectTrigger>
                <SelectContent position="popper">
                  {[...new Set([...(c.model ? [c.model] : []), ...(models[c.provider] ?? [])])].map((model) => <SelectItem key={model} value={model}>{model}</SelectItem>)}
                  {loadingModels === c.provider && <p role="status" className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground"><Breathe size={16} />Loading models…</p>}
                </SelectContent>
              </Select>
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
              {(testing === c.provider || message?.provider === c.provider) && <p role="status" aria-label={`${LABEL[c.provider]} test result`} className={`min-w-0 flex-1 text-xs ${message?.error && !testing ? "text-destructive" : "text-muted-foreground"}`}>{testing === c.provider ? <span className="flex items-center gap-2"><Breathe size={12} />Testing…</span> : message?.text}</p>}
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
              <label htmlFor="ai-provider" className="text-xs text-muted-foreground">Provider</label>
              <Select value={addable} onValueChange={(value) => { setProvider(value as typeof provider); setKey(""); }} disabled={busy}>
                <SelectTrigger autoFocus id="ai-provider" className="data-[size=default]:h-9 w-full"><SelectValue /></SelectTrigger>
                <SelectContent position="popper">{unused.map((p) => <SelectItem key={p} value={p}>{LABEL[p]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ai-key" className="text-xs text-muted-foreground">API key</label>
              <Input id="ai-key" type="password" autoComplete="off" spellCheck={false} maxLength={500} placeholder="API key" value={key} onChange={(event) => setKey(event.target.value)} disabled={busy} className="h-9" />
            </div>
            {addable === "groq" && <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" className="block text-xs text-muted-foreground underline underline-offset-2">Get a Groq key</a>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setKey(""); setAdding(false); setMessage(null); }}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || !key.trim()}>{busy ? "Checking key…" : "Save"}</Button>
            </div>
          </form>
        </li>}
      </ol>
      </SortableContext>
      </DndContext>
      </div>
      </details>
      {!testing && !message?.provider && (busy || message) && <p role="status" aria-label="AI connection update" aria-live="polite" className={`flex items-center gap-2 text-xs ${message?.error && !busy ? "text-destructive" : "text-muted-foreground"}`}>{busy ? <><Breathe size={16} />Updating connection…</> : message?.text}</p>}
    </section>
  );
}

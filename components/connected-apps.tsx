"use client";

import { Check, Copy, Plug } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { disconnect, getConnections } from "@/app/connect/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Settings → Use your own AI app: the connector address, and the apps that can use this library (D-443). */
export function ConnectedApps() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getConnections>> | "failed" | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  useEffect(() => { getConnections().then(setData, () => setData("failed")); }, []);

  if (!data) return <section aria-labelledby="connected-apps" className="space-y-4"><Heading /><p role="status" className="text-xs text-ink-muted">Loading…</p></section>;
  if (data === "failed") return <section aria-labelledby="connected-apps" className="space-y-4"><Heading /><p role="status" className="text-xs text-danger">Couldn’t load this. Reopen Settings to try again.</p></section>;

  return <section aria-labelledby="connected-apps" className="space-y-4">
    <Heading />
    <p className="text-xs leading-5 text-ink-muted">Connect Claude or another AI app to use your saved inspiration in your projects, and to save, tag and tidy links from there. It runs on your own subscription, not your Pandora AI allowance.</p>
    <div className="space-y-3 rounded-xl border bg-surface p-4">
      <label htmlFor="connector-address" className="block text-xs text-ink-muted">Connector address</label>
      <div className="flex items-center gap-2">
        <Input id="connector-address" readOnly value={data.url} onFocus={(event) => event.target.select()} className="h-9 min-w-0 flex-1" />
        <Button variant="outline" size="lg" onClick={() => navigator.clipboard?.writeText(data.url).then(() => { setCopied(true); setMessage({ text: "Address copied." }); }, () => setMessage({ text: "Couldn’t copy. Select the address and copy it yourself.", error: true }))}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? "Copied" : "Copy"}</Button>
      </div>
      <p className="text-xs leading-5 text-ink-muted">In Claude, open Settings, then Connectors, choose Add custom connector and paste this address.</p>
    </div>
    {!data.apps ? <p className="text-xs text-danger">Couldn’t load your connected apps. Reopen Settings to try again.</p>
      : data.apps.length > 0 && <ul aria-label="Connected apps" className="space-y-2">
        {data.apps.map((app) => <li key={app.clientId} className="flex items-center gap-3 rounded-xl border bg-surface p-4">
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium">{app.name}</p>
            <p className="text-xs leading-5 text-ink-muted [overflow-wrap:anywhere]">{app.host} · {app.canWrite ? "Can read, save and remove dead links" : "Can read"} · Since {day.format(new Date(app.since))}</p>
          </div>
          <Button variant="outline" size="sm" disabled={busy} aria-label={`Disconnect ${app.name}, ${app.host}`} onClick={() => start(async () => {
            const res = await disconnect(app.clientId).catch(() => ({ error: "Couldn't reach Pandora. Try again." }));
            if ("error" in res) return setMessage({ text: res.error, error: true });
            setMessage({ text: `${app.name} is disconnected.` });
            setData({ ...data, apps: data.apps!.filter((one) => one.clientId !== app.clientId) });
          })}>Disconnect</Button>
        </li>)}
      </ul>}
    {message && <p role="status" aria-label="Connected apps update" className={`text-xs ${message.error ? "text-danger" : "text-ink-muted"}`}>{message.text}</p>}
  </section>;
}

function Heading() {
  return <h3 id="connected-apps" className="flex items-center gap-2 font-sans text-sm"><Plug aria-hidden className="size-4 text-ink-muted" />Use your own AI app</h3>;
}

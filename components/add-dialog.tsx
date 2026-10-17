"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type RefObject } from "react";
import { toast } from "sonner";
import { deleteItems, previewLink, saveItem, type LinkPreview } from "@/app/app/actions";
import { addWithAi, discoverComponents, getAiStatus } from "@/app/app/ai-actions";
import { LinkThumb } from "@/components/link-thumb";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { DockPanel } from "@/components/dock-panel";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ADD_CHUNK } from "@/lib/ai-tags";
import { queueAdd } from "@/lib/pending-adds";
import { parseUrl } from "@/lib/url";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (e: Event) => void;
  existingTags?: string[];
  rootColors?: [string, string][];
  /** A link from /share or ?add= — the dialog opens on it pre-filled (FR-4). */
  initialUrl?: string;
  anchorRef: RefObject<HTMLDivElement | null>;
  /** Called with the saved (or already-saved) link's id, so the graph can fly to it. */
  onSaved?: (id: string) => void;
  /** Called with every link a bulk add saved, so the graph can page through them (D-104). */
  onBulkAdded?: (ids: string[]) => void;
};
type Failure = { url: string; reason: string };
// "ok": tag and add automatically (D-102). "down": single links save untagged and get tagged later (D-103); bulk is blocked.
// "none": no AI connected, so the manual dialog (D-69).
type Ai = "checking" | "ok" | "down" | "none";

/** The workspace's Add inspiration dialog: auto-tagged adds, whole websites, lists, or manual tagging without an AI. */
export function AddDialog({ open, onOpenChange: setOpen, onCloseAutoFocus, existingTags = [], rootColors: roots = [], initialUrl, anchorRef, onSaved, onBulkAdded }: Props) {
  const router = useRouter();
  const rootColors = new Map(roots);
  const shared = initialUrl;
  const [mode, setMode] = useState<"link" | "import">("link");
  const [ai, setAi] = useState<Ai>("checking");

  // single link (manual path)
  const [url, setUrl] = useState(shared ?? "");
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, startLoading] = useTransition();
  const [saving, startSaving] = useTransition();

  // automatic adds and imports
  const [list, setList] = useState("");
  const [importTags, setImportTags] = useState<string[]>([]);
  const [run, setRun] = useState<{ label: string; done: number; total: number } | null>(null);
  const cancelled = useRef(false);
  const [failures, setFailures] = useState<Failure[]>([]);

  useEffect(() => {
    if (!open) return;
    getAiStatus()
      .then((s) => setAi(!s.connected ? "none" : s.status === "ok" ? "ok" : "down"))
      .catch(() => setAi("none"));
  }, [open]);

  const reset = () => {
    setUrl("");
    setPreview(null);
    setTitle("");
    setNote("");
    setTags([]);
    setError("");
  };

  const loadPreview = (raw: string) =>
    startLoading(async () => {
      const res = await previewLink(raw);
      setPreview("error" in res ? null : res);
      setError("error" in res ? res.error : "");
      if (!("error" in res)) setTitle(res.title);
    });

  /** One Undo for everything an add saved, however many links that was. */
  const undoable = (message: string, ids: string[]) =>
    toast.success(message, {
      duration: 10_000,
      action: {
        label: "Undo",
        onClick: async () => {
          const res = await deleteItems(ids);
          if ("error" in res) return void toast.error(res.error);
          toast(ids.length === 1 ? "Removed it" : `Removed ${res.deleted} links`);
          router.refresh();
        },
      },
    });

  const done = () => {
    reset();
    setOpen(false);
    router.refresh();
  };

  /** Adds `urls` ADD_CHUNK at a time with AI tags; stops when cancelled or when the AI stops answering. */
  const addAll = async (urls: string[], label: string, opts: { parentId?: string; extraTags?: string[] } = {}) => {
    const ids: string[] = [];
    let stopped = "";
    cancelled.current = false;
    for (let i = 0; i < urls.length && !cancelled.current; i += ADD_CHUNK) {
      setRun({ label, done: i, total: urls.length });
      const chunk = urls.slice(i, i + ADD_CHUNK);
      const res = await addWithAi(chunk, opts).catch(() => ({ error: "Lost the connection." }));
      if ("aiError" in res) {
        stopped = `${res.aiError.error} The other ${urls.length - i} weren't added.`;
        break;
      }
      if ("error" in res) {
        stopped = `${res.error} The other ${urls.length - i} weren't added.`;
        break;
      }
      ids.push(...res.added.map((a) => a.id));
      setFailures((f) => [...f, ...res.skipped.filter((s) => !s.duplicateId).map((s) => ({ url: s.url, reason: s.reason }))]);
    }
    setRun(null);
    return { ids, stopped };
  };

  const finishBulk = (ids: string[], stopped: string) => {
    if (stopped) toast.error(stopped);
    if (!ids.length) return void (!stopped && toast("Nothing new to add: those links are already in your library."));
    undoable(`${ids.length} link${ids.length === 1 ? "" : "s"} added`, ids);
    done();
    onBulkAdded?.(ids);
  };

  /** Paste and go: one link, or a whole library split into one node per component (D-100, D-102). */
  const autoAdd = async (href: string) => {
    setError("");
    setFailures([]);
    try {
      let components: string[] = [];
      if (ai === "ok") {
        setRun({ label: "Looking for components on this site…", done: 0, total: 0 });
        const found = await discoverComponents(href);
        if ("components" in found) components = found.components;
      }
      setRun({ label: "Reading and tagging…", done: 0, total: 0 });
      const first = await addWithAi([href], { orphanIfAiDown: true });
      if ("error" in first) return setError(first.error);
      if ("aiError" in first) return loadPreview(href); // no AI after all: tag by hand
      const site = first.added[0];
      const parentId = site?.id ?? first.skipped[0]?.duplicateId;

      if (components.length && parentId) {
        const host = new URL(href).hostname.replace(/^www\./, "");
        const { ids, stopped } = await addAll(components, `Adding components from ${host}`, { parentId });
        return finishBulk(site ? [site.id, ...ids] : ids, stopped);
      }
      if (!site) {
        toast("Already in your library");
        done();
        return parentId && onSaved?.(parentId);
      }
      undoable(first.aiDown ? `Added “${site.title}” untagged. Your AI isn't answering; it'll tag this when it's back.` : `Added “${site.title}”${site.tags.length ? ` · ${site.tags.join(", ")}` : ""}`, [site.id]);
      done();
      onSaved?.(site.id);
    } catch {
      // The request never reached us: probably offline after all.
      if (queueAdd(href)) {
        toast("You're offline. This link will be added when you're back.");
        done();
      } else setError("Couldn't reach Pandora. Check your connection and try again.");
    } finally {
      setRun(null);
    }
  };

  const submit = (raw: string) => {
    const parsed = parseUrl(raw);
    if (!raw.trim() || run || (parsed?.href ?? raw) === preview?.url) return; // blur after paste shouldn't run it twice
    if (!parsed) return loadPreview(raw); // shows the "not a web link" message
    if (!navigator.onLine) {
      if (!queueAdd(parsed.href)) return setError("You're offline, and this browser can't keep the link. Try again when you're online.");
      toast("You're offline. This link will be added when you're back.");
      return done();
    }
    if (ai === "ok" || ai === "down") void autoAdd(parsed.href);
    else loadPreview(raw);
  };

  // Keyboard: N or Ctrl/⌘+K opens, unless the user is typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "n" && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  // A link this dialog was opened with (share sheet) goes through the same path once the AI check is in.
  const started = useRef(false);
  useEffect(() => {
    const startingUrl = shared;
    if (!startingUrl || ai === "checking" || started.current) return;
    started.current = true;
    submit(startingUrl);
    if (shared) router.replace("/app", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the link this page was opened with
  }, [ai]);

  const save = () =>
    startSaving(async () => {
      if (!preview) return;
      const res = await saveItem({
        url: preview.url,
        title,
        description: preview.description,
        note,
        image: preview.image,
        favicon: preview.favicon,
        siteName: preview.siteName,
        tags,
      });
      if (!("id" in res)) return setError(res.error);
      undoable(`Saved “${title}”`, [res.id]);
      done();
      onSaved?.(res.id);
    });

  const runImport = async () => {
    const urls = [...new Set(list.split(/\r?\n/).map((l) => parseUrl(l)?.href).filter((u): u is string => !!u))];
    setFailures(list.split(/\r?\n/).filter((l) => l.trim() && !parseUrl(l)).map((l) => ({ url: l.trim(), reason: "Not a web link" })));
    const { ids, stopped } = await addAll(urls, "Adding your links", { extraTags: importTags });
    finishBulk(ids, stopped);
  };

  const running = run !== null;
  const host = preview ? new URL(preview.url).hostname : "";
  // D-103: lists and whole websites need an AI that is answering; single links never do.
  const bulkBlocked = ai !== "ok" ? (ai === "checking" ? "Checking your AI…" : "Lists need a working AI to tag them. Connect or fix it in Settings, or add links one at a time.") : "";

  return (
      <DockPanel open={open} onOpenChange={(o) => (setOpen(o), !o && !running && (reset(), setFailures([])))}
        anchorRef={anchorRef} onCloseAutoFocus={onCloseAutoFocus}
        title={mode === "link" ? "Add inspiration" : "Import links"}
        description={mode === "link" ? "Paste anything you found: a component library, a post, a site." : "One link per line. Titles, thumbnails and tags are added for you."}>

          {mode === "link" ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="add-url" className="text-sm">Link URL</label>
                <Input
                  id="add-url"
                  autoFocus
                  inputMode="url"
                  spellCheck={false}
                  value={url}
                  placeholder="https://"
                  className="h-10"
                  disabled={running}
                  onChange={(e) => setUrl(e.target.value)}
                  onPaste={(e) => submit(e.clipboardData.getData("text"))}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), submit(url))}
                  onBlur={() => submit(url)}
                  aria-describedby="add-status"
                />
              </div>

              <p id="add-status" role="status" aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
                {loading ? "Fetching preview…" : error ? <span role="alert" className="text-destructive">✕ {error}</span> : preview?.duplicate ? (
                  <>
                    Already saved as “{preview.duplicate.title ?? host}”.{" "}
                    <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => (onSaved?.(preview.duplicate!.id), reset(), setOpen(false))}>
                      Show it
                    </button>
                  </>
                ) : run ? "" : ai === "ok" ? "Your AI tags it and adds it to your graph. Paste a whole library to add each component." : ai === "down" ? "Your AI isn't answering: links are added untagged and tagged once it's back." : preview ? "" : "No AI connected: tag it yourself, or connect one in Settings."}
              </p>

              {preview && !loading && (
                <>
                  <div className="grid grid-cols-[112px_1fr] gap-3">
                    <LinkThumb src={preview.image} host={host} />
                    <div className="min-w-0 space-y-1">
                      <label htmlFor="add-title" className="sr-only">Title</label>
                      <Input id="add-title" value={title} onChange={(e) => setTitle(e.target.value)} className="h-8" />
                      <p className="line-clamp-2 text-xs text-muted-foreground">{preview.description || preview.siteName}</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="tags" className="text-sm">Tags</label>
                    <TagInput value={tags} onChange={setTags} existing={existingTags} rootColors={rootColors} />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="add-note" className="text-sm">Note</label>
                    <Textarea id="add-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Why you saved it" />
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="import-list" className="text-sm">Links</label>
                <Textarea id="import-list" value={list} onChange={(e) => setList(e.target.value)} rows={7} spellCheck={false} disabled={running || !!bulkBlocked} placeholder={"https://magicui.design\nhttps://x.com/…"} className="font-mono text-xs" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="tags" className="text-sm">Extra tags for every link (optional)</label>
                <TagInput value={importTags} onChange={setImportTags} existing={existingTags} rootColors={rootColors} />
              </div>
              {bulkBlocked && <p role="status" className="text-xs text-muted-foreground">{bulkBlocked}</p>}
            </div>
          )}

          {run && (
            <div role="status" aria-live="polite" className="space-y-2 text-sm">
              <p>
                {run.label}
                {run.total > 0 && ` · ${run.done} of ${run.total}`}
              </p>
              <div className="h-1 overflow-hidden rounded-full bg-muted">
                {/* An unknown total shows a full, quiet bar rather than a fake percentage. */}
                <div className="h-full bg-foreground/60 transition-[width] motion-reduce:transition-none" style={{ width: `${run.total ? Math.max(4, (run.done / run.total) * 100) : 100}%` }} />
              </div>
            </div>
          )}
          {failures.length > 0 && (
            <div role="alert" className="max-h-32 space-y-1 overflow-auto rounded-md border border-destructive/40 p-2 text-xs">
              <p className="text-destructive">✕ {failures.length} not added</p>
              {failures.map((f) => (
                <p key={f.url} className="truncate text-muted-foreground">
                  {f.url}: {f.reason}
                </p>
              ))}
            </div>
          )}

          <DialogFooter className="items-center sm:justify-between">
            <Button variant="ghost" size="sm" onClick={() => setMode(mode === "link" ? "import" : "link")} disabled={running}>
              {mode === "link" ? "Import a list instead" : "Save a single link"}
            </Button>
            {running ? (
              <Button variant="outline" onClick={() => (cancelled.current = true)}>
                Stop after this batch
              </Button>
            ) : mode === "link" ? (
              preview ? (
                <Button onClick={save} disabled={loading || saving || !!preview.duplicate}>
                  {saving ? "Saving…" : "Save"}
                </Button>
              ) : (
                <Button onClick={() => submit(url)} disabled={!url.trim() || loading}>
                  Add
                </Button>
              )
            ) : (
              <Button onClick={runImport} disabled={!list.trim() || !!bulkBlocked}>
                Add links
              </Button>
            )}
          </DialogFooter>
      </DockPanel>
  );
}

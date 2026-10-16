"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type RefObject } from "react";
import { toast } from "sonner";
import { previewLink, saveItem, type LinkPreview } from "@/app/app/actions";
import { suggestTags } from "@/app/app/ai-actions";
import { LinkThumb } from "@/components/link-thumb";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { DockPanel } from "@/components/dock-panel";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
};
type Failure = { url: string; reason: string };

/** The workspace's Add inspiration dialog: save one link with a preview, or import a list (FR-3, FR-5). */
export function AddDialog({ open, onOpenChange: setOpen, onCloseAutoFocus, existingTags = [], rootColors: roots = [], initialUrl, anchorRef, onSaved }: Props) {
  const router = useRouter();
  const rootColors = new Map(roots);
  const shared = initialUrl;
  const [mode, setMode] = useState<"link" | "import">("link");

  // single link
  const [url, setUrl] = useState(shared ?? "");
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, startLoading] = useTransition();
  const [saving, startSaving] = useTransition();
  const [ai, setAi] = useState<{ text: string; error?: boolean } | null>(null);
  const latest = useRef(""); // the link AI tags belong to; a late answer for an older link is dropped

  // import
  const [list, setList] = useState("");
  const [importTags, setImportTags] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failures, setFailures] = useState<Failure[]>([]);

  const reset = () => {
    setUrl("");
    setPreview(null);
    setTitle("");
    setNote("");
    setTags([]);
    setError("");
    setAi(null);
    latest.current = "";
  };

  // D-74: AI tags arrive pre-filled for you to confirm; silent when no AI is connected (D-69).
  const suggestFor = async (p: LinkPreview) => {
    latest.current = p.url;
    setAi({ text: "Your AI is suggesting tags…" });
    try {
      const res = await suggestTags({ url: p.url, title: p.title, description: p.description, siteName: p.siteName });
      if (latest.current !== p.url) return;
      if ("tags" in res && res.tags.length) {
        setTags((typed) => (typed.length ? typed : res.tags));
        setAi({ text: "✦ Suggested by your AI. Edit them before saving." });
      } else setAi("reason" in res && res.reason !== "not_connected" ? { text: res.error, error: true } : null);
    } catch {
      if (latest.current === p.url) setAi({ text: "Couldn't reach your AI. You can still tag this link by hand.", error: true });
    }
  };

  const loadPreview = (raw: string) =>
    startLoading(async () => {
      const res = await previewLink(raw);
      setPreview("error" in res ? null : res);
      setError("error" in res ? res.error : "");
      if (!("error" in res)) {
        setTitle(res.title);
        if (!res.duplicate) void suggestFor(res);
      }
    });
  // Compare parsed hrefs so blur after paste (or "x.com" vs "https://x.com/") doesn't refetch and wipe the form.
  const fetchPreview = (raw: string) => raw.trim() && (parseUrl(raw)?.href ?? raw) !== preview?.url && loadPreview(raw);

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

  useEffect(() => {
    if (!shared) return;
    loadPreview(shared);
    router.replace("/app", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the link this page was opened with
  }, []);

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
      toast.success(`Saved “${title}”`);
      reset();
      setOpen(false);
      router.refresh();
      onSaved?.(res.id);
    });

  const runImport = async () => {
    const urls = [...new Set(list.split(/\r?\n/).map((l) => parseUrl(l)?.href).filter((u): u is string => !!u))];
    const skipped = list.split(/\r?\n/).filter((l) => l.trim() && !parseUrl(l)).map((l) => ({ url: l.trim(), reason: "Not a web link" }));
    setFailures(skipped);
    setProgress({ done: 0, total: urls.length });
    // shortcut: one at a time (~1–3 s per link); add a small concurrency pool if imports get large
    for (const [i, u] of urls.entries()) {
      const res = await saveItem({ url: u, tags: importTags });
      if ("error" in res) setFailures((f) => [...f, { url: u, reason: res.error }]);
      setProgress({ done: i + 1, total: urls.length });
    }
    toast.success(`Imported ${urls.length} link${urls.length === 1 ? "" : "s"}`);
    router.refresh();
  };

  const importing = progress !== null && progress.done < progress.total;
  const host = preview ? new URL(preview.url).hostname : "";

  return (
      <DockPanel open={open} onOpenChange={(o) => (setOpen(o), !o && !importing && (reset(), setProgress(null)))}
        anchorRef={anchorRef} onCloseAutoFocus={onCloseAutoFocus}
        title={mode === "link" ? "Add inspiration" : "Import links"}
        description={mode === "link" ? "Paste anything you found: a component library, a post, a site." : "One link per line. Titles and thumbnails are fetched for you."}>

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
                  onChange={(e) => setUrl(e.target.value)}
                  onPaste={(e) => fetchPreview(e.clipboardData.getData("text"))}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), fetchPreview(url))}
                  onBlur={() => fetchPreview(url)}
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
                ) : ""}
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
                    {ai && <p role="status" aria-live="polite" className={`text-xs ${ai.error ? "text-destructive" : "text-muted-foreground"}`}>{ai.text}</p>}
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
                <Textarea id="import-list" value={list} onChange={(e) => setList(e.target.value)} rows={7} spellCheck={false} disabled={importing} placeholder={"https://magicui.design\nhttps://x.com/…"} className="font-mono text-xs" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="tags" className="text-sm">Tags for every link (optional)</label>
                <TagInput value={importTags} onChange={setImportTags} existing={existingTags} rootColors={rootColors} />
              </div>
              {progress && (
                <div role="status" aria-live="polite" className="space-y-2 text-sm">
                  <p>
                    {progress.done} of {progress.total} saved
                  </p>
                  <div className="h-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-foreground transition-[width]" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 100}%` }} />
                  </div>
                </div>
              )}
              {failures.length > 0 && (
                <div role="alert" className="max-h-32 space-y-1 overflow-auto rounded-md border border-destructive/40 p-2 text-xs">
                  <p className="text-destructive">✕ {failures.length} not imported</p>
                  {failures.map((f) => (
                    <p key={f.url} className="truncate text-muted-foreground">
                      {f.url}: {f.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="items-center sm:justify-between">
            <Button variant="ghost" size="sm" onClick={() => setMode(mode === "link" ? "import" : "link")} disabled={importing}>
              {mode === "link" ? "Import a list instead" : "Save a single link"}
            </Button>
            {mode === "link" ? (
              <Button onClick={save} disabled={!preview || loading || saving || !!preview.duplicate}>
                {saving ? "Saving…" : "Save"}
              </Button>
            ) : (
              <Button onClick={runImport} disabled={importing || !list.trim()}>
                {importing ? "Importing…" : "Import"}
              </Button>
            )}
          </DialogFooter>
      </DockPanel>
  );
}

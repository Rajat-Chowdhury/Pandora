"use client";

import { ArrowUp, Paperclip, Square, Tags, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteItems, previewLink, saveItem, type LinkPreview } from "@/app/app/actions";
import { addWithAi, discoverComponents, getAiStatus } from "@/app/app/ai-actions";
import { ComposerTags } from "@/components/composer-tags";
import { AiStatusIcon } from "@/components/ai-status-icon";
import { LinkThumb } from "@/components/link-thumb";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { parseAddText, splitKnown } from "@/lib/add-text";
import { parseImportFile } from "@/lib/import-files";
import { ADD_CHUNK } from "@/lib/ai-tags";
import { queueAdd } from "@/lib/pending-adds";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingTags?: string[];
  rootColors?: [string, string][];
  /** A link from /share or ?add= — the pill opens on it and adds it (FR-4). */
  initialUrl?: string;
  /** URL submitted from the empty canvas; does not change the page route. */
  draftUrl?: string;
  /** Called with the saved (or already-saved) link's id, so the graph can fly to it. */
  onSaved?: (id: string) => void;
  /** Called with every link a bulk add saved, so the graph can page through them (D-104). */
  onBulkAdded?: (ids: string[]) => void;
  onBusyChange?: (busy: boolean) => void;
  onSettings?: () => void;
  /** Empty canvas (D-140): the pill sits centre stage, always open, with nothing to close back to. */
  persistent?: boolean;
  /** Your saved links, to catch duplicates before anything is fetched or tagged (D-141). */
  library?: { id: string; url: string; title: string }[];
};
type Failure = { url: string; reason: string };
// "ok": tag and add automatically (D-102). "down": single links save untagged and get tagged later (D-103); bulk is blocked.
// "none": no AI connected, so you tag it yourself (D-69).
type Ai = "checking" | "ok" | "down" | "none";

/**
 * Add, as a Gemini-style pill that takes the dock's place (D-121): type or paste links in your own words,
 * e.g. "two scroll effects for the portfolio https://… https://…". Every link is added; the words guide the AI's tags
 * and become the note. One link, many links or a whole library all go through the same box.
 */
export function AddDialog({ open, onOpenChange: setOpen, existingTags = [], rootColors: roots = [], initialUrl, draftUrl, onSaved, onBulkAdded, onBusyChange, onSettings, persistent = false, library = [] }: Props) {
  const isOpen = open || persistent;
  const router = useRouter();
  const rootColors = new Map(roots);
  const shared = initialUrl;
  const [ai, setAi] = useState<Ai>("checking");
  const [text, setText] = useState(shared ?? draftUrl ?? "");
  const textInput = useRef<HTMLTextAreaElement>(null);
  const [tagMode, setTagMode] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const extraTags = [...new Set([...selectedTags, ...parseAddText(text).tags])];

  // No AI and one link: a preview chip with a tag field above the pill.
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [note, setNote] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, startLoading] = useTransition();
  const [saving, startSaving] = useTransition();

  const [run, setRun] = useState<{ label: string; done: number; total: number } | null>(null);
  const cancelled = useRef(false);
  const [failures, setFailures] = useState<Failure[]>([]);
  const [already, setAlready] = useState<{ id: string; title: string }[]>([]); // links you typed that you already have
  const alreadyCount = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    getAiStatus()
      .then((s) => setAi(!s.connected ? "none" : s.status === "ok" ? "ok" : "down"))
      .catch(() => setAi("none"));
  }, [isOpen]);

  const reset = () => {
    setText("");
    setTagMode(false);
    setSelectedTags([]);
    setPreview(null);
    setNote("");
    setTags([]);
    setError("");
    setFailures([]);
    setAlready([]);
  };
  const close = () => {
    if (persistent) return;
    if (run) return; // a running add finishes (or stops) first
    reset();
    setOpen(false);
  };

  const loadPreview = (url: string) =>
    startLoading(async () => {
      const res = await previewLink(url);
      setPreview("error" in res ? null : res);
      setError("error" in res ? res.error : "");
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

  type AddOpts = { parentId?: string; extraTags?: string[]; context?: string };
  /** Adds `urls` ADD_CHUNK at a time with AI tags; stops when cancelled or when the AI stops answering. */
  const addAll = async (urls: string[], label: string, opts: AddOpts) => {
    const ids: string[] = [];
    let stopped = "";
    cancelled.current = false;
    for (let i = 0; i < urls.length && !cancelled.current; i += ADD_CHUNK) {
      setRun({ label, done: i, total: urls.length });
      const res = await addWithAi(urls.slice(i, i + ADD_CHUNK), opts).catch(() => ({ error: "Lost the connection." }));
      if ("aiError" in res || "error" in res) {
        stopped = `${"aiError" in res ? res.aiError.error : res.error} The other ${urls.length - i} weren't added.`;
        break;
      }
      ids.push(...res.added.map((a) => a.id));
      setFailures((f) => [...f, ...res.skipped.filter((s) => !s.duplicateId).map((s) => ({ url: s.url, reason: s.reason }))]);
    }
    setRun(null);
    return { ids, stopped };
  };

  /** Bookmarks HTML or CSV (D-148): grouped by folder/CSV tags, then the same AI add path, one Undo, review pager. */
  const fileInput = useRef<HTMLInputElement>(null);
  const importFile = async (file: File) => {
    if (run) return;
    setError("");
    setFailures([]);
    setPreview(null);
    const links = parseImportFile(file.name, await file.text());
    if (!links.length) return setError("No links found in that file. Use a browser's bookmarks export (.html) or a CSV with a url column.");
    const { fresh, known } = splitKnown(links.map((l) => l.url), library);
    setAlready(known);
    alreadyCount.current = known.length;
    if (!fresh.length) return;
    if (ai !== "ok") return setError(ai === "checking" ? "Checking your AI… try again in a second." : "Importing a file needs a working AI to tag the links. Connect or fix it in Settings.");
    const byTags = new Map<string, string[]>();
    for (const l of links) if (fresh.includes(l.url)) byTags.set(l.tags.join("|"), [...(byTags.get(l.tags.join("|")) ?? []), l.url]);
    const ids: string[] = [];
    let stopped = "";
    for (const [key, urls] of byTags) {
      const res = await addAll(urls, `Importing ${file.name}`, { extraTags: [...selectedTags, ...key.split("|").filter(Boolean)] });
      ids.push(...res.ids);
      if ((stopped = res.stopped)) break;
    }
    finishBulk(ids, stopped);
  };

  const finishBulk = (ids: string[], stopped: string) => {
    if (stopped) toast.error(stopped);
    if (!ids.length) return void (!stopped && toast("Nothing new to add: those links are already in your library."));
    const had = alreadyCount.current ? ` · ${alreadyCount.current} already in your library` : "";
    undoable(`${ids.length} link${ids.length === 1 ? "" : "s"} added${had}`, ids);
    done();
    onBulkAdded?.(ids);
  };

  /** One link: added and tagged, or a whole library split into one node per component (D-100, D-102). */
  const autoAdd = async (href: string, context: string, extraTags: string[]) => {
    try {
      let components: string[] = [];
      if (ai === "ok") {
        setRun({ label: "Looking for components on this site…", done: 0, total: 0 });
        const found = await discoverComponents(href);
        if ("components" in found) components = found.components;
      }
      setRun({ label: "Reading and tagging…", done: 0, total: 0 });
      const first = await addWithAi([href], { orphanIfAiDown: true, extraTags, context });
      if ("error" in first) return setError(first.error);
      if ("aiError" in first) return (setNote(context), loadPreview(href)); // no AI after all: tag it yourself
      const site = first.added[0];
      const parentId = site?.id ?? first.skipped[0]?.duplicateId;

      if (components.length && parentId) {
        const host = new URL(href).hostname.replace(/^www\./, "");
        const { ids, stopped } = await addAll(components, `Adding components from ${host}`, { parentId, extraTags, context });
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

  const submit = (raw = text) => {
    if (run || loading || saving) return;
    const { urls, context, tags: inlineTags } = parseAddText(raw);
    const extraTags = [...new Set([...selectedTags, ...inlineTags])];
    setFailures([]);
    if (!urls.length) return setError(raw.trim() ? "There's no link in that yet. Paste one, like magicui.design." : "");
    setError("");
    setPreview(null);
    // D-141: drop links you already have before fetching or tagging anything.
    const { fresh, known } = splitKnown(urls, library);
    setAlready(known);
    alreadyCount.current = known.length;
    if (!fresh.length) return; // the status line says they're already there, with Show it
    if (!navigator.onLine) {
      if (extraTags.length) return setError("You’re offline. Keep this draft and submit when online to save its #tags.");
      if (fresh.length > 1) return setError("You're offline. Add one link at a time until you're back.");
      if (!queueAdd(fresh[0])) return setError("You're offline, and this browser can't keep the link. Try again when you're online.");
      toast("You're offline. This link will be added when you're back.");
      return done();
    }
    if (fresh.length === 1) {
      if (ai === "ok" || ai === "down") return void autoAdd(fresh[0], context, extraTags);
      setNote(context);
      return loadPreview(fresh[0]);
    }
    // D-103: several links need an AI that's answering.
    if (ai !== "ok") return setError(ai === "checking" ? "Checking your AI… try again in a second." : "Several links at once need a working AI to tag them. Connect or fix it in Settings, or add one at a time.");
    void addAll(fresh, `Adding ${fresh.length} links`, { extraTags, context }).then(({ ids, stopped }) => finishBulk(ids, stopped));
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

  // A link the pill was opened with (share sheet, empty-canvas composer) goes through the same path once the AI check is in.
  const started = useRef(false);
  useEffect(() => {
    const startingUrl = shared ?? draftUrl;
    if (!startingUrl || ai === "checking" || started.current) return;
    started.current = true;
    submit(startingUrl);
    if (shared) router.replace("/app", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the link this page was opened with
  }, [ai]);

  const save = () =>
    startSaving(async () => {
      if (!preview) return;
      const res = await saveItem({ url: preview.url, title: preview.title, description: preview.description, note, image: preview.image, favicon: preview.favicon, siteName: preview.siteName, tags: [...extraTags, ...tags] });
      if (!("id" in res)) return setError(res.error);
      undoable(`Saved “${preview.title}”`, [res.id]);
      done();
      onSaved?.(res.id);
    });

  const running = run !== null;
  const busy = loading || saving || running || (ai === "checking" && !!(shared ?? draftUrl)); // a starting link waits on the AI check
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);

  if (!isOpen) return null;
  const host = preview ? new URL(preview.url).hostname : "";
  const hint = ai === "ok" ? "Your AI tags and adds them. Paste a whole library to add every component." : ai === "down" ? "Your AI isn't answering: a link is added untagged and tagged once it's back." : ai === "none" ? "No AI connected: you'll tag it yourself, or connect one in Settings." : "Checking your AI connection…";

  return (
    <div className="workspace-composer-view mx-auto w-full space-y-2" onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), close())}>
      {preview && !loading && (
        <div className="flex items-center gap-3 rounded-2xl border bg-card/90 p-2 backdrop-blur-xl">
          <LinkThumb src={preview.image} host={host} className="w-20 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="truncate text-sm">{preview.title}</p>
            <label htmlFor="tags" className="sr-only">Tags</label>
            <TagInput value={tags} onChange={setTags} existing={existingTags} rootColors={rootColors} />
          </div>
          <Button size="sm" onClick={save} disabled={saving || !!preview.duplicate}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      )}

      <div role="status" aria-live="polite" className="space-y-1.5 px-4 text-center text-xs text-muted-foreground empty:hidden">
        {run ? (
          <>
            <p>
              {run.label}
              {run.total > 0 && ` · ${run.done} of ${run.total}`}
            </p>
            {/* An unknown total shows a full, quiet bar rather than a fake percentage. */}
            <div className="mx-auto h-0.5 max-w-xs overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-foreground/60 transition-[width] motion-reduce:transition-none" style={{ width: `${run.total ? Math.max(4, (run.done / run.total) * 100) : 100}%` }} />
            </div>
          </>
        ) : loading ? (
          "Fetching preview…"
        ) : error ? (
          <span role="alert" className="text-destructive">✕ {error}</span>
        ) : already.length && !preview ? (
          <>
            {already.length === 1 ? `Already in your library: “${already[0].title}”.` : `All ${already.length} are already in your library.`}{" "}
            <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => {
              const ids = already.map((a) => a.id);
              reset();
              if (!persistent) setOpen(false);
              if (ids.length === 1) onSaved?.(ids[0]);
              else onBulkAdded?.(ids);
            }}>
              {already.length === 1 ? "Show it" : "Show them"}
            </button>
          </>
        ) : preview?.duplicate ? (
          <>
            Already saved as “{preview.duplicate.title ?? host}”.{" "}
            <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => (onSaved?.(preview.duplicate!.id), reset(), setOpen(false))}>
              Show it
            </button>
          </>
        ) : preview ? (
          "Add tags, then Save. Your words are kept as the note."
        ) : null}
      </div>
      {failures.length > 0 && (
        <div role="alert" className="max-h-24 space-y-1 overflow-auto rounded-xl border border-destructive/40 bg-card/90 p-2 text-xs">
          <p className="text-destructive">✕ {failures.length} not added</p>
          {failures.map((f) => (
            <p key={f.url} className="truncate text-muted-foreground">
              {f.url}: {f.reason}
            </p>
          ))}
        </div>
      )}

      <Collapsible open={tagMode} asChild>
      <form
        aria-label="Add inspiration"
        data-tag-mode={tagMode}
        className="workspace-composer border bg-card/90 p-2 backdrop-blur-xl focus-within:border-foreground/30 motion-reduce:transition-none"
        onSubmit={(e) => (e.preventDefault(), submit())}
      >
        <div className="flex items-center gap-1">
        {!persistent && <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Close" title="Close (Esc)" disabled={running} onClick={close}><X aria-hidden /></Button>}
        <label htmlFor="add-text" className="sr-only">Links, and what they are</label>
        <textarea
          ref={textInput}
          id="add-text"
          data-slot="composer" // globals.css: slotted fields show focus on their container (the pill border), not an inner outline
          autoFocus
          rows={1}
          spellCheck={false}
          value={text}
          disabled={running}
          placeholder="Paste links or describe what you found…"
          className="field-sizing-content max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-sm leading-5 outline-none placeholder:text-muted-foreground disabled:opacity-60"
          onChange={(e) => (setText(e.target.value), error && setError(""), already.length && setAlready([]))}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), submit())}
        />
        <AiStatusIcon available={ai === "ok"} checking={ai === "checking"} message={hint} onSettings={onSettings} />
        <input ref={fileInput} type="file" accept=".html,.htm,.csv,text/html,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} />
        <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Import bookmarks or CSV" title="Import bookmarks (.html) or CSV" disabled={running} onClick={() => fileInput.current?.click()}><Paperclip aria-hidden /></Button>
        <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Add a tag" aria-pressed={tagMode} title="Toggle tag mode" disabled={running} onClick={() => { setTagMode((mode) => !mode); if (tagMode) requestAnimationFrame(() => textInput.current?.focus()); }}><Tags aria-hidden />{selectedTags.length > 0 && <span className="sr-only">{selectedTags.length} selected</span>}</Button>
        {running ? (
          <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Stop after this batch" title="Stop after this batch" onClick={() => (cancelled.current = true)}>
            <Square aria-hidden className="size-3.5 fill-current" />
          </Button>
        ) : (
            <Button type="submit" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Add" disabled={!text.trim() || loading || saving}>
              <ArrowUp aria-hidden />
            </Button>
        )}
        </div>
        <CollapsibleContent className="composer-tags-reveal"><ComposerTags disabled={running} value={selectedTags} onChange={setSelectedTags} existing={existingTags} rootColors={rootColors} onExit={() => { setTagMode(false); textInput.current?.focus(); }} /></CollapsibleContent>
      </form>
      </Collapsible>
    </div>
  );
}

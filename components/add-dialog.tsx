"use client";
import { useWorkspaceOperation } from "@/components/workspace-operation";
import { useTabState } from "@/components/tab-sync";
import { refreshWorkspace } from "@/lib/tab-sync";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { undoToastOptions } from "@/lib/undo-toast";
import { deleteItems, previewLink, saveItem, type LinkPreview } from "@/app/app/actions";
import { addWithAi, getAiStatus } from "@/app/app/ai-actions";
import { AddTextField } from "@/components/add-text-field";
import { AddComposer } from "@/components/add-composer";
import { AiStatusIcon } from "@/components/ai-status-icon";
import { LinkThumb } from "@/components/link-thumb";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { dropHashtag, hashtagAt, parseAddText, splitKnown } from "@/lib/add-text";
import { canonicalTag, slugifyTagPath, tagColor } from "@/lib/tags";
import { ADD_CHUNK, MAX_ADD } from "@/lib/ai-tags";
import { announceAiResult, showManualTagHint } from "@/lib/ai-notice";
import { queueAdd } from "@/lib/pending-adds";
import { captureAction } from "@/lib/analytics";

type Props = {
  accountId?:string;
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
 * and become the note. Pasted links turn into chips (D-227); a component library is one link like any other.
 */
export function AddDialog({ accountId, open, onOpenChange: setOpen, existingTags = [], rootColors: roots = [], initialUrl, draftUrl, onSaved, onBulkAdded, onBusyChange, onSettings, persistent = false, library = [] }: Props) {
  const isOpen = open || persistent;
  const router = useRouter();
  const rootColors = new Map(roots);
  const shared = initialUrl;
  const [ai, setAi] = useState<Ai>("checking");
  const [text, setText] = useTabState("add-draft",shared ?? draftUrl ?? "");
  const textInput = useRef<HTMLTextAreaElement>(null);
  const composer = useRef<HTMLFormElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const [tagMode, setTagMode] = useTabState("add-tag-mode",false);
  const [selectedTags, setSelectedTags] = useTabState<string[]>("add-tags",[]);
  // Pasted links become removable chips, like Notion's link mentions (D-227); the box keeps only your words.
  const [links, setLinks] = useTabState<string[]>("add-links",[]);
  /** Puts `inserted` in place of text[start, end), with its links taken out as chips. False when it has no links. */
  const chipLinks = (box: HTMLTextAreaElement, start: number, end: number, inserted: string) => {
    const { urls } = parseAddText(inserted);
    if (!urls.length) return false;
    const all = [...new Set([...links, ...urls])];
    setLinks(all.slice(0, MAX_ADD));
    if (all.length > MAX_ADD) setError(`Up to ${MAX_ADD} links at a time. The other ${all.length - MAX_ADD} weren't added.`);
    // Keep the words and #tags that came with the links.
    const rest = inserted.split(/\s+/).filter((t) => t && !parseAddText(t).urls.length).join(" ");
    setText(text.slice(0, start) + rest + text.slice(end));
    requestAnimationFrame(() => box.setSelectionRange(start + rest.length, start + rest.length));
    return true;
  };
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const box = e.currentTarget;
    if (chipLinks(box, box.selectionStart, box.selectionEnd, e.clipboardData.getData("text"))) e.preventDefault();
  };
  const extraTags = [...new Set([...selectedTags, ...parseAddText(text).tags])];
  // Twitter-style #tags (D-180): typing #mot in the box suggests your tags; Tab or Enter turns it into a chip.
  const [caret, setCaret] = useState(0);
  const [activeTag, setActiveTag] = useState(0);
  const hash = tagMode ? null : hashtagAt(text, caret);
  const hashQuery = hash ? slugifyTagPath(hash.query) : "";
  const tagOptions = (() => {
    if (!hashQuery) return [];
    const matches = existingTags.filter((t) => !selectedTags.includes(t) && t.includes(hashQuery)).slice(0, 6);
    const typed = canonicalTag(hashQuery, [...existingTags, ...selectedTags]); // "animations" → your "motion"
    return typed && !selectedTags.includes(typed) && !matches.includes(typed) ? [...matches, typed] : matches;
  })();
  const tagIndex = Math.min(activeTag, Math.max(0, tagOptions.length - 1));
  const pickTag = (tag: string) => {
    if (!hash) return;
    if (selectedTags.length < 10) setSelectedTags((tags) => (tags.includes(tag) ? tags : [...tags, tag]));
    const next = dropHashtag(text, hash.start, caret);
    setText(next.text);
    setCaret(next.caret);
    setActiveTag(0);
    requestAnimationFrame(() => textInput.current?.setSelectionRange(next.caret, next.caret));
  };

  // No AI and one link: a preview chip with a tag field above the pill.
  const [preview, setPreview] = useTabState<LinkPreview | null>("add-preview",null);
  const [note, setNote] = useTabState("add-note","");
  const [tags, setTags] = useTabState<string[]>("add-preview-tags",[]);
  const [error, setError] = useState("");
  const [loading, startLoading] = useTransition();
  const [saving, startSaving] = useTransition();

  const [run, setRun] = useTabState<{label:string;done:number;total:number}|null>("add-run",null);
  const operation=useWorkspaceOperation("add");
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
    setLinks([]);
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
    if (run || operation.operation) return; // a running add finishes (or stops) first
    reset();
    setOpen(false);
  };

  const loadPreview = (url: string) =>
    startLoading(async () => {
      const id=operation.begin();
      if(!id)return;
      setRun({label:"Reading link…",done:0,total:0});
      try {
        const res = await previewLink(url,id);
        if(operation.wasStopped(id) || ("cancelled" in res && res.cancelled))return;
        setPreview("error" in res ? null : res);
        setError("error" in res ? res.error : "");
      } catch {setError("Couldn't read this link. Try again.");}
      finally {operation.finish(id);setRun(null);}
    });

  /** One Undo for everything an add saved, however many links that was. */
  const undoable = (message: string, ids: string[]) =>
    toast.success(message, {
      ...undoToastOptions(),
      action: {
        label: "Undo",
        onClick: async () => {
          const res = await deleteItems(ids);
          if ("error" in res) return void toast.error(res.error);
          toast.success(ids.length === 1 ? "Removed it" : `Removed ${res.deleted} links`);
          refreshWorkspace(router);
        },
      },
    });

  const done = () => {
    reset();
    setOpen(false);
    refreshWorkspace(router);
  };

  type AddOpts = { parentId?: string; extraTags?: string[]; context?: string };
  /**
   * Adds `urls` ADD_CHUNK at a time with AI tags; stops when cancelled or on an error. If the AI is busy the links are
   * still saved, untagged, and tagged later by the catch-up (D-311), same as a single link.
   */
  const addAll = async (urls: string[], label: string, opts: AddOpts) => {
    const ids: string[] = [];
    let stopped = "";
    let aiDown = "";
    const operationId=operation.begin();
    if(!operationId)return {ids,stopped:"Another Add is running. Wait for it to finish.",aiDown};
    for (let i = 0; i < urls.length; i += ADD_CHUNK) {
      setRun({ label, done: i, total: urls.length });
      const res = await addWithAi(urls.slice(i, i + ADD_CHUNK), { ...opts, operationId, orphanIfAiDown: true }).catch(() => ({ error: "Lost the connection." }));
      if("cancelled" in res && res.cancelled){if("added" in res)ids.push(...res.added.map(a=>a.id));stopped="Stopped. Already saved links were kept.";break;}
      announceAiResult(res);
      if ("aiError" in res || "error" in res) {
        stopped = `${"aiError" in res ? res.aiError.error : res.error} The other ${urls.length - i} weren't added.`;
        break;
      }
      if (res.aiDown) aiDown = res.aiDown;
      ids.push(...res.added.map((a) => a.id));
      setFailures((f) => [...f, ...res.skipped.filter((s) => !s.duplicateId).map((s) => ({ url: s.url, reason: s.reason }))]);
    }
    setRun(null);
    operation.finish(operationId);
    return { ids, stopped, aiDown };
  };

  const finishBulk = (ids: string[], stopped: string, aiDown = "") => {
    if (stopped) toast.error(stopped);
    if (aiDown && ids.length) showManualTagHint();
    if (!ids.length) return void (!stopped && toast.info("Nothing new to add: those links are already in your library."));
    const had = alreadyCount.current ? ` · ${alreadyCount.current} already in your library` : "";
    captureAction("import_completed", ids.length);
    undoable(`${ids.length} link${ids.length === 1 ? "" : "s"} added${had}`, ids);
    done();
    onBulkAdded?.(ids);
  };

  /** One link, added and tagged (D-102). A component library stays one node, tagged by what it collects (D-227). */
  const autoAdd = async (href: string, context: string, extraTags: string[]) => {
    const operationId=operation.begin();
    if(!operationId)return;
    let manual=false;
    try {
      setRun({ label: "Reading and tagging…", done: 0, total: 0 });
      const first = await addWithAi([href], { orphanIfAiDown: true, extraTags, context, operationId });
      if("cancelled" in first && first.cancelled && !("added" in first && first.added.length))return;
      announceAiResult(first);
      if ("error" in first) return setError(first.error);
      if ("aiError" in first) {manual=true;setNote(context);return;} // no AI after all: tag it yourself
      const site = first.added[0];
      const parentId = site?.id ?? first.skipped[0]?.duplicateId;
      if (!site) {
        toast.info("Already in your library");
        done();
        return parentId && onSaved?.(parentId);
      }
      undoable(first.aiDown ? `Added “${site.title}” without AI tagging` : `Added “${site.title}”${site.tags.length ? ` · ${site.tags.join(", ")}` : ""}`, [site.id]);
      captureAction("link_saved", 1);
      done();
      onSaved?.(site.id);
    } catch {
      if(operation.wasStopped(operationId))return;
      if (!navigator.onLine && queueAdd(href,accountId)) {
        toast.info("You're offline. This link will be added when you're back.");
        done();
      } else setError("Couldn't reach Pandora. Check your connection and try again.");
    } finally {
      operation.finish(operationId);
      setRun(null);
      if(manual)loadPreview(href);
    }
  };

  const submit = (raw = text) => {
    if (run || operation.operation || loading || saving) return;
    if ((raw.trim() || links.length) && addButton.current && composer.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const button = addButton.current.getBoundingClientRect(), form = composer.current.getBoundingClientRect();
      setRipple({ x: button.left + button.width / 2 - form.left, y: button.top + button.height / 2 - form.top, id: performance.now() });
    }
    const parsed = parseAddText(raw);
    const { context, tags: inlineTags } = parsed;
    const urls = [...new Set([...links, ...parsed.urls])];
    const extraTags = [...new Set([...selectedTags, ...inlineTags])];
    setFailures([]);
    if (!urls.length) {
      // Words but no link (D-212): say so in a toast and keep what was typed.
      if (raw.trim()) toast.info("No asset found. Please attach a link to add.", { id: "add-no-link" });
      return setError("");
    }
    if (urls.length > MAX_ADD) return setError(`Up to ${MAX_ADD} links at a time. Remove ${urls.length - MAX_ADD} and add again.`);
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
      if (!queueAdd(fresh[0],accountId)) return setError("You're offline, and this browser can't keep the link. Try again when you're online.");
      toast.info("You're offline. This link will be added when you're back.");
      return done();
    }
    if (fresh.length === 1) {
      if (ai === "ok" || ai === "down") return void autoAdd(fresh[0], context, extraTags);
      setNote(context);
      return loadPreview(fresh[0]);
    }
    // D-103: several links need an AI that's answering.
    if (ai !== "ok") return setError(ai === "checking" ? "Checking your AI… try again in a second." : "Several links at once need a working AI to tag them. Connect or fix it in Settings, or add one at a time.");
    void addAll(fresh, `Adding ${fresh.length} links`, { extraTags, context }).then(({ ids, stopped, aiDown }) => finishBulk(ids, stopped, aiDown));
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
      const operationId=operation.begin();
      if(!operationId)return;
      try {
      const res = await saveItem({ url: preview.url, title: preview.title, description: preview.description, note, image: preview.image, favicon: preview.favicon, siteName: preview.siteName, tags: [...extraTags, ...tags], operationId });
      if (!("id" in res)) return setError(res.error);
      captureAction("link_saved", 1);
      undoable(`Saved “${preview.title}”`, [res.id]);
      showManualTagHint();
      done();
      onSaved?.(res.id);
      } finally {operation.finish(operationId);}
    });

  const running = run !== null || !!operation.operation;
  const busy = loading || saving || running || (ai === "checking" && !!(shared ?? draftUrl)); // a starting link waits on the AI check
  useEffect(() => {
    onBusyChange?.(busy);
    return () => onBusyChange?.(false);
  }, [busy, onBusyChange]);

  if (!isOpen) return null;
  const host = preview ? new URL(preview.url).hostname : "";
  const hint = ai === "ok" ? "AI tags them for you." : ai === "down" ? "AI is busy right now: a link is added untagged and tagged once it's back." : ai === "none" ? "No AI right now: you'll tag it yourself." : "Checking AI…";

  return (
    <div className="workspace-composer-view mx-auto w-full space-y-2" onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), close())}>
      {preview && !loading && (
        <div className="flex items-center gap-3 rounded-2xl border bg-card/90 p-2 backdrop-blur-xl">
          <LinkThumb src={preview.image} host={host} className="w-20 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="truncate text-sm">{preview.title}</p>
            <TagInput value={tags} onChange={setTags} existing={existingTags} rootColors={rootColors} />
          </div>
          <Button size="sm" onClick={save} disabled={saving || running || !!preview.duplicate}>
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

      <AddComposer formRef={composer} submitRef={addButton}
        links={links} onLinksChange={setLinks} tags={selectedTags} onTagsChange={setSelectedTags}
        rootColors={rootColors} existingTags={existingTags} tagMode={tagMode}
        onTagModeChange={next => { setTagMode(next); if (!next) requestAnimationFrame(() => textInput.current?.focus()); }}
        running={running} submitDisabled={(!text.trim() && !links.length) || loading || saving}
        onSubmit={submit} onClose={persistent ? undefined : close} onStop={()=>void operation.stop()} stopping={operation.operation?.status==="cancel_requested"}
        status={<AiStatusIcon available={ai === "ok"} checking={ai === "checking"} message={hint} onSettings={onSettings} />}
        ripple={ripple && <span key={ripple.id} aria-hidden className="workspace-add-ripple" style={{ left: ripple.x, top: ripple.y }} onAnimationEnd={() => setRipple(null)} />}
        input={<><label htmlFor="add-text" className="sr-only">Links, and what they are</label><AddTextField
          ref={textInput}
          id="add-text"
          data-slot="composer" // globals.css: slotted fields show focus on their container (the pill border), not an inner outline
          autoFocus
          rows={1}
          spellCheck={false}
          value={text}
          disabled={running}
          placeholder="Paste links—be as descriptive as possible…"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={tagOptions.length > 0}
          aria-controls="add-tag-options"
          aria-activedescendant={tagOptions.length ? `add-tag-option-${tagIndex}` : undefined}
          onPaste={onPaste}
          onChange={(e) => (setText(e.target.value), setCaret(e.target.selectionStart), setActiveTag(0), error && setError(""), already.length && setAlready([]))}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
          onKeyDown={(e) => {
            if (tagOptions.length && (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey))) return void (e.preventDefault(), pickTag(tagOptions[tagIndex]));
            if (tagOptions.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) return void (e.preventDefault(), setActiveTag((tagIndex + (e.key === "ArrowDown" ? 1 : tagOptions.length - 1)) % tagOptions.length));
            // A typed link becomes a chip when you press Space after it (D-227).
            if (e.key === " " && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) {
              const caret = e.currentTarget.selectionStart, word = /\S+$/.exec(text.slice(0, caret));
              if (word && chipLinks(e.currentTarget, word.index, caret, word[0])) return void e.preventDefault();
            }
            // Backspace at the very start removes the last link chip whole (D-227).
            if (e.key === "Backspace" && links.length && e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === 0) return void (e.preventDefault(), setLinks((l) => l.slice(0, -1)));
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        /></>}
        suggestions={<>
        {tagOptions.length > 0 && (
          <ul id="add-tag-options" role="listbox" aria-label="Tag suggestions" className="absolute inset-x-2 bottom-full z-50 mb-2 max-h-48 overflow-y-auto rounded-xl border bg-popover p-1 text-sm shadow-md">
            {tagOptions.map((tag, i) => (
              <li key={tag} id={`add-tag-option-${i}`} role="option" aria-selected={i === tagIndex}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 ${i === tagIndex ? "bg-accent text-accent-foreground" : ""}`}
                onMouseDown={(e) => (e.preventDefault(), pickTag(tag))} onMouseEnter={() => setActiveTag(i)}>
                <span aria-hidden className="size-1.5 rounded-full" style={{ background: tagColor(tag, rootColors) }} />
                {existingTags.includes(tag) ? tag : `Add #${tag}`}
              </li>
            ))}
            <li aria-hidden className="px-2 pt-1 text-xs text-muted-foreground">Tab or Enter to add</li>
          </ul>
        )}
        </>}
      />
    </div>
  );
}

"use client";

import { ArrowUp, Link2, Square, Tags, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteItems, previewLink, saveItem, type LinkPreview } from "@/app/app/actions";
import { addWithAi, getAiStatus } from "@/app/app/ai-actions";
import { ComposerTags } from "@/components/composer-tags";
import { TagChip } from "@/components/tag-chip";
import { AiStatusIcon } from "@/components/ai-status-icon";
import { LinkThumb } from "@/components/link-thumb";
import { TagInput } from "@/components/tag-input";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible";
import { dropHashtag, hashtagAt, parseAddText, splitKnown } from "@/lib/add-text";
import { canonicalTag, slugifyTagPath, tagColor } from "@/lib/tags";
import { ADD_CHUNK, MAX_ADD } from "@/lib/ai-tags";
import { announceAiSwitch } from "@/lib/ai-notice";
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
 * and become the note. Pasted links turn into chips (D-227); a component library is one link like any other.
 */
export function AddDialog({ open, onOpenChange: setOpen, existingTags = [], rootColors: roots = [], initialUrl, draftUrl, onSaved, onBulkAdded, onBusyChange, onSettings, persistent = false, library = [] }: Props) {
  const isOpen = open || persistent;
  const router = useRouter();
  const rootColors = new Map(roots);
  const shared = initialUrl;
  const [ai, setAi] = useState<Ai>("checking");
  const [text, setText] = useState(shared ?? draftUrl ?? "");
  const textInput = useRef<HTMLTextAreaElement>(null);
  const composer = useRef<HTMLFormElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const [tagMode, setTagMode] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  // Pasted links become removable chips, like Notion's link mentions (D-227); the box keeps only your words.
  const [links, setLinks] = useState<string[]>([]);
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

  type AddOpts = { parentId?: string; extraTags?: string[]; context?: string; approved?: string[] };
  /** Adds `urls` ADD_CHUNK at a time with AI tags; stops when cancelled or when the AI stops answering. */
  const addAll = async (urls: string[], label: string, opts: AddOpts) => {
    const ids: string[] = [];
    let stopped = "";
    cancelled.current = false;
    for (let i = 0; i < urls.length && !cancelled.current; i += ADD_CHUNK) {
      setRun({ label, done: i, total: urls.length });
      const res = await addWithAi(urls.slice(i, i + ADD_CHUNK), opts).catch(() => ({ error: "Lost the connection." }));
      announceAiSwitch(res);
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

  const finishBulk = (ids: string[], stopped: string) => {
    if (stopped) toast.error(stopped);
    if (!ids.length) return void (!stopped && toast("Nothing new to add: those links are already in your library."));
    const had = alreadyCount.current ? ` · ${alreadyCount.current} already in your library` : "";
    undoable(`${ids.length} link${ids.length === 1 ? "" : "s"} added${had}`, ids);
    done();
    onBulkAdded?.(ids);
  };

  /** One link, added and tagged (D-102). A component library stays one node, tagged by what it collects (D-227). */
  const autoAdd = async (href: string, context: string, extraTags: string[]) => {
    try {
      setRun({ label: "Reading and tagging…", done: 0, total: 0 });
      const first = await addWithAi([href], { orphanIfAiDown: true, extraTags, context });
      announceAiSwitch(first);
      if ("error" in first) return setError(first.error);
      if ("aiError" in first) return (setNote(context), loadPreview(href)); // no AI after all: tag it yourself
      const site = first.added[0];
      const parentId = site?.id ?? first.skipped[0]?.duplicateId;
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
      if (raw.trim()) toast("No asset found. Please attach a link to add.", { id: "add-no-link" });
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
  const hint = ai === "ok" ? "Your AI tags them." : ai === "down" ? "Your AI isn't answering: a link is added untagged and tagged once it's back." : ai === "none" ? "No AI connected: you'll tag it yourself, or connect one in Settings." : "Checking your AI connection…";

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
        ref={composer}
        aria-label="Add inspiration"
        data-tag-mode={tagMode}
        style={!tagMode && selectedTags.length > 0 ? { borderBottomLeftRadius: "var(--workspace-tag-corner)", borderBottomRightRadius: "var(--workspace-tag-corner)" } : undefined}
        className="workspace-composer relative border bg-card/90 p-2 backdrop-blur-xl focus-within:border-foreground/30 motion-reduce:transition-none"
        onSubmit={(e) => (e.preventDefault(), submit())}
      >
        {ripple && <span key={ripple.id} aria-hidden className="workspace-add-ripple" style={{ left: ripple.x, top: ripple.y }} onAnimationEnd={() => setRipple(null)} />}
        {links.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 px-1 pb-2" aria-label="Links to add">
            {links.map((href) => {
              const u = new URL(href), label = `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}`;
              return <li key={href} title={href} className="inline-flex max-w-[min(15rem,100%)] items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs leading-5">
                <Link2 aria-hidden className="size-3 shrink-0 text-muted-foreground" />
                {/* Long links fade out at the end instead of an ellipsis; only when they actually overflow. */}
                <span ref={(el) => void el?.toggleAttribute("data-clip", el.scrollWidth > el.clientWidth)} className="min-w-0 overflow-hidden whitespace-nowrap data-clip:[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)]">{label}</span>
                <button type="button" disabled={running} aria-label={`Remove link ${label}`} className="rounded-full p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setLinks((l) => l.filter((x) => x !== href))}><X aria-hidden className="size-3" /></button>
              </li>;
            })}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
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
          placeholder="Paste links—be as descriptive as possible…"
          className="field-sizing-content order-first max-h-40 min-h-10 w-full min-w-0 basis-full sm:order-none sm:w-auto sm:flex-1 sm:basis-auto resize-none bg-transparent px-1 py-2.5 text-sm leading-5 outline-none placeholder:text-muted-foreground disabled:opacity-60"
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
        />
        <div className="mb-1 ml-auto shrink-0 sm:ml-0"><AiStatusIcon available={ai === "ok"} checking={ai === "checking"} message={hint} onSettings={onSettings} /></div>
        <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Add a tag" aria-pressed={tagMode} title="Toggle tag mode" disabled={running} onClick={() => { setTagMode((mode) => !mode); if (tagMode) requestAnimationFrame(() => textInput.current?.focus()); }}><Tags aria-hidden />{selectedTags.length > 0 && <span className="sr-only">{selectedTags.length} selected</span>}</Button>
        {running ? (
          <Button type="button" variant="ghost" size="icon" className="size-10 shrink-0 rounded-full" aria-label="Stop after this batch" title="Stop after this batch" onClick={() => (cancelled.current = true)}>
            <Square aria-hidden className="size-3.5 fill-current" />
          </Button>
        ) : (
            <Button ref={addButton} type="submit" size="icon" className="workspace-add size-10 shrink-0 overflow-hidden rounded-full" aria-label="Add" disabled={(!text.trim() && !links.length) || loading || saving} onPointerMove={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              event.currentTarget.style.setProperty("--pointer-x", `${event.clientX - box.left}px`);
              event.currentTarget.style.setProperty("--pointer-y", `${event.clientY - box.top}px`);
            }}>
              <ArrowUp aria-hidden />
            </Button>
        )}
        </div>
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
        {!tagMode && selectedTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2" aria-label="Tags for these links">
            {selectedTags.map((name) => (
              <TagChip key={name} name={name} color={tagColor(name, rootColors)} disabled={running} onRemove={() => setSelectedTags((tags) => tags.filter((t) => t !== name))} />
            ))}
          </div>
        )}
        <CollapsibleContent className="composer-tags-reveal"><ComposerTags disabled={running} value={selectedTags} onChange={setSelectedTags} existing={existingTags} rootColors={rootColors} onExit={() => { setTagMode(false); textInput.current?.focus(); }} /></CollapsibleContent>
      </form>
      </Collapsible>
    </div>
  );
}

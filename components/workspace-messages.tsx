"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Download, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { workspaceMessage } from "@/app/app/message-actions";
import { chooseWorkspaceMessage, DAY, type DeviceMessageState, type MessageKind, type MessageState } from "@/lib/workspace-messages";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import "./workspace-messages.css";

const DEVICE_KEY = "pandora:install-message:v1";
type Platform = "android" | "ios" | "chromium" | "safari";
interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
function readDevice(): DeviceMessageState | null {
  try {
    const raw = localStorage.getItem(DEVICE_KEY);
    if (!raw) return { installed: false, nextAt: 0 };
    const value = JSON.parse(raw);
    return typeof value.installed === "boolean" && Number.isFinite(value.nextAt) && value.nextAt >= 0 ? { installed: value.installed, nextAt: value.nextAt } : null;
  } catch { return null; }
}
function saveDevice(value: DeviceMessageState) {
  try { localStorage.setItem(DEVICE_KEY, JSON.stringify(value)); return true; } catch { return false; }
}
function installPlatform(): Platform | null {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua) && /Chrome/.test(ua)) return "android";
  if (/Chrome|Chromium|Edg\//.test(ua)) return "chromium";
  if (/Macintosh/.test(ua) && /Safari/.test(ua)) return "safari";
  return null;
}
function installed() { return matchMedia("(display-mode: standalone), (display-mode: minimal-ui)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone); }

/** Business preferences only: account cooldowns in Supabase; installation state in this browser. */
export function WorkspaceMessages({ account, count, blocked }: { account: string; count: number; blocked: boolean }) {
  const [state, setState] = useState<MessageState | null>(null);
  const [device, setDevice] = useState<DeviceMessageState | null>(null);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [visible, setVisible] = useState<MessageKind | null>(null);
  const [instructions, setInstructions] = useState(false);
  const shown = useRef(false);
  const visibleRef = useRef(visible);
  useEffect(() => { visibleRef.current = visible; }, [visible]);
  const shareKey = `pandora:share-completed:${account}`;

  useEffect(() => {
    let active = true;
    shown.current = false;
    const local = readDevice();
    if (!local) return;
    const next = { ...local, installed: local.installed || installed() };
    if (!saveDevice(next)) return;
    void (async () => {
      let snapshot = await workspaceMessage("visit");
      try {
        if (localStorage.getItem(shareKey)) snapshot = await workspaceMessage("shared") ?? (snapshot ? { ...snapshot, share_done_at: new Date().toISOString() } : null);
      } catch { snapshot = null; }
      if (active) { setDevice(readDevice()); setPlatform(installPlatform()); setState(snapshot); }
    })();
    const offer = (event: Event) => { event.preventDefault(); setInstallEvent(event as InstallEvent); };
    const completed = () => {
      const value = { installed: true, nextAt: 0 };
      saveDevice(value); setDevice(value); setVisible(null); setInstructions(false); setInstallEvent(null);
    };
    const storage = (event: StorageEvent) => {
      if (event.key === DEVICE_KEY) { const value = readDevice(); setDevice(value); if (!value || value.installed) setVisible(null); }
    };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", completed);
    window.addEventListener("storage", storage);
    const display = matchMedia("(display-mode: standalone), (display-mode: minimal-ui)");
    const displayChanged = () => { if (installed()) completed(); };
    display.addEventListener("change", displayChanged);
    return () => { active = false; window.removeEventListener("beforeinstallprompt", offer); window.removeEventListener("appinstalled", completed); window.removeEventListener("storage", storage); display.removeEventListener("change", displayChanged); };
  }, [account, shareKey]);

  useEffect(() => {
    if (!state || !device) return;
    let timer: ReturnType<typeof setTimeout>;
    let version = 0;
    const interrupted = () => blocked || !navigator.onLine || document.hidden || !document.hasFocus()
      || Boolean(document.activeElement?.closest("input,textarea,[contenteditable=true]"))
      || [...document.querySelectorAll<HTMLElement>("[data-sonner-toast],[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[role=alert]")].some(element => {
        const box = element.getBoundingClientRect();
        return !element.closest("[data-workspace-message]") && box.width > 1 && box.height > 1 && getComputedStyle(element).visibility !== "hidden" && (element.getAttribute("role") !== "alert" || !!element.textContent?.trim());
      });
    const reset = (event?: Event) => {
      version++; clearTimeout(timer);
      if (interrupted()) { setVisible(null); return; }
      if (visibleRef.current && event && ["pointerdown", "keydown", "input", "wheel", "touchstart"].includes(event.type) && event.target instanceof Element && !event.target.closest("[data-workspace-message]")) { setVisible(null); return; }
      if (shown.current || visibleRef.current) return;
      const current = version;
      timer = setTimeout(() => void (async () => {
        if (interrupted() || current !== version) return;
        const kind = chooseWorkspaceMessage(state, device, count, !!platform || !!installEvent, Date.now());
        if (!kind) return;
        // Fail closed when browser preferences cannot persist; never nag after reload.
        if (kind === "install" && !saveDevice({ ...device, nextAt: Date.now() + 30 * DAY })) return;
        const result = await workspaceMessage("show", kind);
        if (!result) return;
        shown.current = true;
        setState(result);
        if (kind === "install") setDevice(readDevice());
        // An interruption during the claim consumes the slot quietly, rather than appearing over work.
        if (result.claimed && current === version && !interrupted()) setVisible(kind);
      })(), 15_000);
    };
    const events = ["pointerdown", "pointermove", "keydown", "input", "wheel", "touchstart", "focusin", "visibilitychange"];
    events.forEach(event => document.addEventListener(event, reset, { passive: true }));
    window.addEventListener("online", reset); window.addEventListener("offline", reset); window.addEventListener("focus", reset); window.addEventListener("blur", reset);
    const observer = new MutationObserver(() => reset());
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "aria-hidden", "data-state"] });
    reset();
    return () => { version++; clearTimeout(timer); observer.disconnect(); events.forEach(event => document.removeEventListener(event, reset)); window.removeEventListener("online", reset); window.removeEventListener("offline", reset); window.removeEventListener("focus", reset); window.removeEventListener("blur", reset); };
  }, [state, device, count, blocked, platform, installEvent]);

  const dismiss = (event: MouseEvent<HTMLButtonElement>) => {
    if (visible === "install" && device) { const next = { ...device, nextAt: Date.now() + 30 * DAY }; saveDevice(next); setDevice(next); }
    if (visible === "share") void workspaceMessage("dismiss", "share").then(result => { if (result) setState(result); });
    setVisible(null);
    if (event.detail === 0) requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-label="Add new"]')?.focus());
  };
  const share = () => {
    setVisible(null);
    try { localStorage.setItem(shareKey, "1"); } catch { /* Server preference still records the answer. */ }
    void workspaceMessage("shared").then(result => { if (result) setState(result); });
    const data = { title: "Pandora", text: "Save the sites and details you notice. Find them again on a graph.", url: location.origin };
    // Invoke immediately from the click, before awaiting persistence, to retain browser activation.
    void (typeof navigator.share === "function" ? navigator.share(data) : navigator.clipboard?.writeText(data.url).then(() => { toast.success("Link copied. Thanks for sharing Pandora."); }) ?? Promise.reject(new Error("Clipboard unavailable"))).catch(error => {
      if (!(error instanceof Error && error.name === "AbortError")) toast.error("Couldn't share. Copy Pandora's address from the address bar instead.");
    });
  };
  const install = () => {
    setVisible(null);
    if (!installEvent) { setInstructions(true); return; }
    void (async () => {
      try {
        await installEvent.prompt();
        if ((await installEvent.userChoice).outcome === "accepted") {
          const next = { installed: true, nextAt: 0 }; saveDevice(next); setDevice(next);
        }
      } catch { setInstructions(true); }
      finally { setInstallEvent(null); }
    })();
  };
  const installCopy = platform === "android" ? "Add Pandora to your Home Screen, then share links straight to your collection." : platform === "ios" ? "Open your collection like an app, right from your Home Screen." : "Give your collection a place on your desktop. Open Pandora in its own window.";
  return <>
    {visible && device && !blocked && <section data-workspace-message aria-labelledby="workspace-message-title" aria-live="polite" className="workspace-message">
      <div className="mb-4 flex items-center justify-between"><span aria-hidden className="brand-icon size-8" /><Button type="button" variant="ghost" size="icon-xs" aria-label="Dismiss suggestion" onClick={dismiss}><X aria-hidden /></Button></div>
      <h2 id="workspace-message-title" className="text-lg font-semibold tracking-tight">{visible === "share" ? "Enjoying Pandora?" : "Keep Pandora close."}</h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{visible === "share" ? "Good finds are better shared. Invite a friend to start their own collection." : installCopy}</p>
      <div className="mt-5 flex items-center justify-between gap-3">
        <Button type="button" variant="brand-outline" size="sm" className="rounded-full" onClick={dismiss}>{visible === "share" ? "Maybe later" : "Not now"}</Button>
        <Button type="button" variant="brand" size="sm" className="gap-2 rounded-full" onClick={visible === "share" ? share : install}>{visible === "share" ? <Share2 aria-hidden /> : <Download aria-hidden />}{visible === "share" ? "Share Pandora" : !installEvent && platform === "ios" ? "How to install" : "Install Pandora"}</Button>
      </div>
    </section>}
    <Dialog open={instructions} onOpenChange={setInstructions}><DialogContent className="workspace-dialog sm:max-w-sm" onCloseAutoFocus={event => { event.preventDefault(); document.querySelector<HTMLElement>('[aria-label="Add new"]')?.focus(); }}><DialogHeader><DialogTitle>Install Pandora</DialogTitle><DialogDescription>Keep your collection close on this device.</DialogDescription></DialogHeader>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
        {platform === "ios" ? <><li>Open Pandora in Safari.</li><li>Tap Share, then Add to Home Screen.</li><li>Enable Open as Web App if shown, then tap Add.</li></> : platform === "safari" ? <><li>Open Pandora in Safari.</li><li>Choose File, then Add to Dock.</li><li>Choose Add to confirm.</li></> : platform === "android" ? <><li>Open Pandora in Chrome.</li><li>Open the browser menu, then Install and create shortcut.</li><li>Choose Install and follow the instructions.</li></> : <><li>Open Pandora in Chrome or Edge.</li><li>Use the address-bar install icon, or the browser menu’s install option.</li><li>Confirm installation to open Pandora in its own window.</li></>}
      </ol><Button type="button" variant="outline" onClick={() => setInstructions(false)}>Got it</Button>
    </DialogContent></Dialog>
  </>;
}

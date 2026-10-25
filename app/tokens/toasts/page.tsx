"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { CloudOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { undoToastOptions } from "@/lib/undo-toast";

const toasterId = "stack-preview";
const ids = ["stack-undo", "stack-offline", "stack-saved", "stack-error", "stack-extra"];

export default function ToastStackPreview() {
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; ids.forEach(id => toast.dismiss(id)); };
  const show = () => {
    clear();
    toast.info("Deleted “Motion study”", { toasterId, id: ids[0], icon: <Trash2 className="size-4" />, ...undoToastOptions(10_000, true), action: { label: "Undo", onClick: () => toast.success("Link restored", { toasterId, id: ids[0] }) } });
    timers.current = [
      setTimeout(() => toast.info("Offline. Edits stay on this device.", { toasterId, id: ids[1], icon: <CloudOff className="size-4" />, duration: Infinity }), 800),
      setTimeout(() => toast.success("Reference saved to your collection", { toasterId, id: ids[2], duration: 12_000 }), 1600),
      setTimeout(() => toast.error("Couldn’t reach Pandora. Try again.", { toasterId, id: ids[3], duration: 14_000 }), 2400),
    ];
  };
  useEffect(() => () => { timers.current.forEach(clearTimeout); ids.forEach(id => toast.dismiss(id)); }, []);
  return <main className="mx-auto max-w-3xl space-y-6 px-6 py-12">
    <h1 className="text-3xl">Toast stack demo</h1>
    <p className="text-sm leading-6 text-muted-foreground">Uses the app’s real toast styles, icons and countdown. Start with a 10-second deletion toast; three more arrive above it. No saved data changes.</p>
    <p className="text-sm text-muted-foreground">The stack expands automatically while an Undo countdown is present, then collapses when it leaves. Other messages expand on hover. Deletion keeps its fixed deadline, including while hovering.</p>
    <div className="flex flex-wrap gap-3">
      <Button onClick={show}>Replay timed-first stack</Button>
      <Button variant="outline" onClick={() => toast.warning("AI usage is low.", { toasterId, id: ids[4], duration: 10_000 })}>Add another toast</Button>
      <Button variant="outline" onClick={() => toast.dismiss(ids[0])}>Dismiss timed toast</Button>
      <Button variant="outline" onClick={clear}>Clear toasts</Button>
    </div>
    <Toaster id={toasterId} position="bottom-center" visibleToasts={5} gap={8} offset={24} mobileOffset={{ bottom: 24, left: 16, right: 16 }} />
  </main>;
}

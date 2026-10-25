"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { undoToastOptions } from "@/lib/undo-toast";

function showPreview() {
  return toast.success("Reference saved to your collection", {
    ...undoToastOptions(),
    action: { label: "Undo", onClick: () => toast.success("Preview action undone") },
  });
}

export default function UndoPreview() {
  useEffect(() => { const id = showPreview(); return () => { toast.dismiss(id); }; }, []);
  return <main className="mx-auto w-full max-w-3xl space-y-5 px-6 py-12">
    <h1 className="text-3xl">Undo toast preview</h1>
    <p className="text-sm leading-6 text-muted-foreground">The brand-gradient bar counts down the 10-second Undo window. Hover over the toast to pause it, or use Undo to try the action. This preview changes no saved data.</p>
    <Button variant="outline" onClick={showPreview}>Show Undo toast again</Button>
  </main>;
}

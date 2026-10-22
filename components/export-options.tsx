"use client";

import { useState } from "react";
import { FileJson, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ExportOptions() {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  async function download(format: "json" | "csv" | "markdown") {
    setPending(format);
    setError("");
    try {
      const response = await fetch(`/api/export?format=${format}`);
      if (!response.ok) throw new Error("Export failed. Check that you're signed in and try again.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `pandora-graph.${format === "markdown" ? "md" : format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't export. Please try again.");
    } finally {
      setPending(null);
    }
  }
  return <div className="space-y-3 text-left">
    <p className="text-sm text-muted-foreground">Your whole library, including tags and manual connections.</p>
    {(["json", "csv", "markdown"] as const).map((format) => <Button key={format} variant="outline" className="h-auto min-h-14 w-full justify-start gap-5 whitespace-normal px-3 py-3 text-left" aria-label={format === "markdown" ? "Markdown" : format.toUpperCase()} aria-describedby={`export-${format}-hint`} disabled={pending !== null} onClick={() => download(format)}>
      {format === "json" ? <FileJson aria-hidden /> : format === "csv" ? <FileSpreadsheet aria-hidden /> : <FileText aria-hidden />}
      <span className="flex min-w-0 flex-col gap-1"><span>{pending === format ? "Exporting…" : format === "markdown" ? "Markdown" : format.toUpperCase()}</span><span id={`export-${format}-hint`} className="text-xs font-normal text-muted-foreground">{format === "json" ? "Best for backups · full metadata" : format === "csv" ? "Best for spreadsheets" : "Best for notes"}</span></span>
    </Button>)}
    <p className="text-xs leading-5 text-muted-foreground">Not included: thumbnail files or account secrets.</p>
    <p role="status" className="text-sm text-destructive">{error}</p>
  </div>;
}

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
  return <div className="space-y-3 text-center">
    <p className="text-sm text-muted-foreground">Export your whole library, including tags and manual connections. JSON keeps all metadata; CSV works in spreadsheets; Markdown is for notes. Thumbnail files and account secrets are excluded.</p>
    {(["json", "csv", "markdown"] as const).map((format) => <Button key={format} variant="outline" className="h-11 w-full justify-center gap-3" disabled={pending !== null} onClick={() => download(format)}>{format === "json" ? <FileJson aria-hidden /> : format === "csv" ? <FileSpreadsheet aria-hidden /> : <FileText aria-hidden />}{pending === format ? "Exporting…" : format === "markdown" ? "Markdown" : format.toUpperCase()}</Button>)}
    <p role="status" className="text-sm text-destructive">{error}</p>
  </div>;
}

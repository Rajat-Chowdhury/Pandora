"use client";
import "./globals.css";
import { useEffect } from "react";
import { ErrorScreen } from "@/components/error-screen";
import { captureError } from "@/lib/analytics";
/** Includes its own document because the root layout may have failed. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { captureError(error); }, [error]);
  return <html lang="en"><body><ErrorScreen onRetry={retry} /></body></html>;
}

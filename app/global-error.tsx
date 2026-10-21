"use client";
import "./globals.css";
import { ErrorScreen } from "@/components/error-screen";
/** Includes its own document because the root layout may have failed. */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <html lang="en"><body><ErrorScreen onRetry={retry} /></body></html>;
}

"use client";
import { useEffect } from "react";
import { ErrorScreen } from "@/components/error-screen";
import { captureError } from "@/lib/analytics";
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    captureError(error);
  }, [error]);
  return <ErrorScreen onRetry={retry} />;
}

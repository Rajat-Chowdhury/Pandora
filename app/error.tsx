"use client";
import { useEffect } from "react";
import { ErrorScreen } from "@/components/error-screen";
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error); // shortcut: console only; wire an error reporter when the app is deployed for others
  }, [error]);
  return <ErrorScreen onRetry={retry} />;
}

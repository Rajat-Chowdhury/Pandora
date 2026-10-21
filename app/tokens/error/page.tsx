"use client";

import { ErrorScreen } from "@/components/error-screen";

export default function ErrorPreview() {
  return <ErrorScreen onRetry={() => location.reload()} />;
}

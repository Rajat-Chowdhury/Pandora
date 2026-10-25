import type { CSSProperties } from "react";

/** Share the visual countdown with Sonner's expiry; deletion keeps its existing wall-clock deadline. */
export function undoToastOptions(duration = 10_000, fixedDeadline = false) {
  return { duration, className: fixedDeadline ? "undo-toast undo-toast-fixed" : "undo-toast", style: { "--undo-duration": `${duration}ms` } as CSSProperties };
}

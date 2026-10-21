"use client";

import type { FormEvent } from "react";
import { toast } from "sonner";

export function fieldProblem(validity: Pick<ValidityState, "valueMissing" | "typeMismatch" | "tooShort" | "patternMismatch">, label: string, minLength = 0) {
  if (validity.valueMissing) return `Enter your ${label.toLowerCase()}.`;
  if (validity.typeMismatch) return `Enter a valid ${label.toLowerCase()}.`;
  if (validity.tooShort) return `Use at least ${minLength} characters for ${label.toLowerCase()}.`;
  if (validity.patternMismatch) return `Check your ${label.toLowerCase()} and try again.`;
  return `Check ${label.toLowerCase()} and try again.`;
}

/** Keep native validation and server checks, but replace the browser's tooltip with our glass toast. */
export function formFeedback(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const field = event.target;
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
  if (field.form?.querySelector(":invalid") !== field) return;
  const label = field.labels?.[0]?.textContent?.trim() || "field";
  field.focus();
  field.setAttribute("aria-invalid", "true");
  field.addEventListener("input", () => field.removeAttribute("aria-invalid"), { once: true });
  const message = fieldProblem(field.validity, label, "minLength" in field ? field.minLength : 0);
  toast.error(message, { id: "form-validation" });
  return message;
}

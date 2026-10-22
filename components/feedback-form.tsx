"use client";

import { useActionState, useState } from "react";
import { submitFeedback } from "@/app/app/feedback";
import { Button } from "@/components/ui/button";
import { formFeedback } from "@/lib/form-feedback";
import { Textarea } from "@/components/ui/textarea";
import { PopupBody } from "@/components/ui/popup-body";

export function FeedbackForm() {
  const [state, action, pending] = useActionState(submitFeedback, {});
  const [message, setMessage] = useState("");
  return (
    <form action={action} onInvalidCapture={formFeedback} className="flex min-h-0 flex-1 flex-col">
      <PopupBody className="space-y-3">
      <label htmlFor="feedback-message" className="block text-sm">What could be better?</label>
      <Textarea id="feedback-message" name="message" required maxLength={2000} rows={5} className="min-h-32"
        placeholder="Share a suggestion, report a problem, or tell us what’s working…"
        value={message} onChange={(event) => setMessage(event.target.value)}
        disabled={pending || state.ok} aria-describedby="feedback-status" />
      </PopupBody>
      <div data-popup-footer className="flex shrink-0 items-center justify-end gap-3 px-6 pt-3 pb-6">
        <p id="feedback-status" role="status" className="flex-1 text-sm text-muted-foreground">{state.message}</p>
        <Button type="submit" className="shrink-0" disabled={pending || state.ok || !message.trim()}>
          {pending ? "Sending…" : state.ok ? "Feedback sent" : "Send feedback"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { MessageSquare } from "lucide-react";
import { FeedbackForm } from "@/components/feedback-form";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** Same form as the workspace's Feedback panel; it asks visitors who aren't signed in to sign in first. */
export function LandingFeedback() {
  return <Dialog>
    <DialogTrigger asChild><button type="button" className="landing-btn landing-btn-ghost landing-btn-lg"><MessageSquare aria-hidden className="size-4" />Send feedback</button></DialogTrigger>
    <DialogContent className="workspace-dialog">
      <DialogTitle>Send feedback</DialogTitle>
      <DialogDescription>Help shape Pandora. You need to be signed in to send it.</DialogDescription>
      <FeedbackForm />
    </DialogContent>
  </Dialog>;
}

"use client";

import { Button } from "@/components/ui/button";

import { MessageSquare } from "lucide-react";
import { FeedbackForm } from "@/components/feedback-form";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** Same form as the workspace's Feedback panel; it asks visitors who aren't signed in to sign in first. */
export function LandingFeedback() {
  return <Dialog>
    <DialogTrigger asChild><Button type="button" variant="brand-outline" size="brand-lg"><MessageSquare aria-hidden className="size-4" />Send feedback</Button></DialogTrigger>
    <DialogContent className="workspace-dialog">
      <DialogHeader><DialogTitle>Send feedback</DialogTitle>
      <DialogDescription>Help shape Pandora. You need to be signed in to send it.</DialogDescription></DialogHeader>
      <FeedbackForm />
    </DialogContent>
  </Dialog>;
}

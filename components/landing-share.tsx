"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export function LandingShare() {
  const [message, setMessage] = useState("");
  async function share() {
    const data = { title: "Pandora", text: "Save the link. Find it again.", url: location.origin };
    const native = typeof navigator.share === "function";
    try {
      if (native) await navigator.share(data);
      else await navigator.clipboard.writeText(data.url);
      setMessage(native ? "" : "Link copied");
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setMessage("Couldn't share. Copy the address bar instead.");
    }
  }
  return <>
    <button type="button" className="landing-btn landing-btn-ghost landing-btn-lg" onClick={share}><Share2 aria-hidden className="size-4" />Share</button>
    <span role="status" className="landing-share-status">{message}</span>
  </>;
}

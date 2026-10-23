"use client";

import { useState } from "react";
import posthog from "posthog-js";
import { Button } from "@/components/ui/button";

export function AnalyticsOptOut() {
  const [off, setOff] = useState(false);
  return <div className="mt-3">
    <Button variant="outline" disabled={off} onClick={() => {
      posthog.opt_out_capturing();
      setOff(true);
    }}>Turn off analytics in this browser</Button>
    <p role="status" className="mt-2 text-sm">{off ? "Analytics is turned off in this browser." : "Your choice is saved in this browser."}</p>
  </div>;
}

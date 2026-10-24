import posthog from "posthog-js";
import { analyticsEvent, captureError, isLocalAnalyticsHost } from "@/lib/analytics";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const privacySignal = navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;

if (key && !privacySignal && !isLocalAnalyticsHost(location.hostname)) {
  try {
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      ui_host: "https://us.posthog.com",
      defaults: "2026-05-30",
      capture_pageview: "history_change",
      capture_pageleave: true,
      autocapture: false,
      person_profiles: "never",
      persistence: "localStorage",
      save_referrer: false,
      save_campaign_params: false,
      respect_dnt: true,
      disable_session_recording: true,
      capture_exceptions: false,
      error_tracking: { exception_steps: { enabled: false } },
      capture_performance: false,
      disable_surveys: true,
      advanced_disable_flags: true,
      disable_external_dependency_loading: true,
      before_send: analyticsEvent,
    });
    // Route browser failures through pre-SDK redaction; do not capture console or request bodies.
    window.addEventListener("error", event => captureError(event.error));
    window.addEventListener("unhandledrejection", event => captureError(event.reason));
  } catch { /* A blocked analytics SDK must not prevent Pandora from loading. */ }
}

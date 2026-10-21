"use client";

import Script from "next/script";
import { useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";

type GoogleId = {
  initialize(options: { client_id: string; callback: (response: { credential: string }) => void; nonce: string; ux_mode: "popup"; itp_support: boolean }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
};
declare global {
  interface Window { google?: { accounts: { id: GoogleId } } }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

/** A one-time value: Google signs its hash into the token, Supabase checks the original, so a token can't be replayed. */
async function makeNonce() {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
  return { raw, hashed: [...digest].map((b) => b.toString(16).padStart(2, "0")).join("") };
}

/**
 * Google's own "Sign in with Google" button (D-225). Sign-in happens on Pandora's address, so Google's screen names
 * Pandora's site (and "Pandora" once the brand is verified) instead of the Supabase project address. Google returns a
 * signed ID token, which Supabase verifies (`signInWithIdToken`). Without a client ID, or if Google's script can't
 * load, `fallback` (the redirect-based button) is shown instead.
 */
export function GoogleSignIn({ next, fallback }: { next?: string; fallback: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(!CLIENT_ID);
  const [error, setError] = useState("");

  const start = async () => {
    const google = window.google?.accounts.id;
    if (!google || !box.current || !CLIENT_ID) return setFailed(true);
    const nonce = await makeNonce();
    google.initialize({
      client_id: CLIENT_ID,
      nonce: nonce.hashed,
      ux_mode: "popup",
      itp_support: true,
      callback: async ({ credential }) => {
        setError("");
        const { error } = await createClient().auth.signInWithIdToken({ provider: "google", token: credential, nonce: nonce.raw });
        if (error) return setError("Google sign-in didn't go through. Try again, or use your email.");
        location.assign(safeNext(next));
      },
    });
    google.renderButton(box.current, { type: "standard", theme: "outline_dark", size: "large", shape: "pill", text: "continue_with", logo_alignment: "left", width: Math.min(box.current.offsetWidth, 400) });
  };

  if (failed) return fallback;
  return <>
    <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => void start()} onError={() => setFailed(true)} />
    <div ref={box} className="auth-google flex min-h-11 w-full justify-center" />
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </>;
}

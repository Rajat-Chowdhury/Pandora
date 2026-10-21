"use client";

import dynamic from "next/dynamic";

const Mesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });

/** The empty-canvas mesh, as on the error screen and the empty workspace, behind sign-in, sign-up and reset. */
export function AuthGlow() {
  return <div aria-hidden className="workspace-aura workspace-empty-aura pointer-events-none absolute -z-10"><Mesh /></div>;
}

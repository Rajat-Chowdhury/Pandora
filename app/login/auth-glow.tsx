"use client";

import dynamic from "next/dynamic";

const Mesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });

export function AuthGlow() {
  return <div className="auth-glow" aria-hidden><Mesh /></div>;
}

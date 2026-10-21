"use client";

import dynamic from "next/dynamic";

const WorkspaceMesh = dynamic(() => import("@/components/workspace-mesh"), { ssr: false });

/** Shared dock glow; surrounding workspace state controls its entrance. */
export function DockAura({ active, animated = true, height }: { active: boolean; animated?: boolean; height?: number }) {
  return <div aria-hidden="true" className="workspace-aura pointer-events-none absolute -z-10" style={height === undefined ? undefined : { height: height + 16, borderRadius: height > 58 ? 36 : 37 }}>{active && <WorkspaceMesh dock animated={animated} />}</div>;
}

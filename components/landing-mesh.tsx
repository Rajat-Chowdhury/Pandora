"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const Mesh = dynamic(() => import("./workspace-mesh"), { ssr: false });

export function LandingMesh() {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => setVisible(entries.at(-1)!.isIntersecting));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={box} className="landing-tile-mesh" aria-hidden>{visible && <Mesh />}</div>;
}

"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const Mesh = dynamic(() => import("./workspace-mesh"), { ssr: false });

export function LandingMesh() {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [generation,setGeneration]=useState(0);
  useEffect(() => {
    const element=box.current!;
    const observer = new IntersectionObserver(entries => setVisible(entries.at(-1)!.isIntersecting));
    const lost=(event:Event)=>{event.preventDefault();element.dataset.shader="fallback";};
    const restore=()=>{delete element.dataset.shader;setGeneration(value=>value+1);};
    const resume=(event:PageTransitionEvent)=>{if(event.persisted)restore();};
    observer.observe(element);
    element.addEventListener("webglcontextlost",lost,true);
    element.addEventListener("webglcontextrestored",restore,true);
    window.addEventListener("pageshow",resume);
    return () => {observer.disconnect();element.removeEventListener("webglcontextlost",lost,true);element.removeEventListener("webglcontextrestored",restore,true);window.removeEventListener("pageshow",resume);};
  }, []);
  return <div ref={box} className="landing-tile-mesh" aria-hidden>{visible && <Mesh key={generation}/>}</div>;
}

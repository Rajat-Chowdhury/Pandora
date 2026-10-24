"use client";

import {useState,type CSSProperties} from "react";
import {LandingMesh} from "@/components/landing-mesh";
import {Button} from "@/components/ui/button";
import "@/app/landing.css";

export default function GrainPreview(){
  const [intensity,setIntensity]=useState(20),[size,setSize]=useState(200);
  return <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
    <h1 className="text-3xl">Landing gradient grain</h1>
    <p className="text-sm text-muted-foreground">Tune the same mesh and fractal-noise texture used on the landing page. The approved app-wide setting is 20% intensity and 200px grain size. Slider changes affect this preview only.</p>
    <div className="landing relative isolate h-[55svh] min-h-80 overflow-hidden rounded-3xl border" aria-label="Gradient noise preview" style={{"--landing-grain-opacity":intensity/100,"--landing-grain-size":`${size}px`} as CSSProperties}><LandingMesh/></div>
    <div className="grid gap-6 sm:grid-cols-2">
      <label className="grid gap-3 text-sm">Noise intensity <output>{intensity}%</output><input aria-label="Noise intensity" type="range" min="0" max="60" value={intensity} onChange={event=>setIntensity(Number(event.target.value))}/></label>
      <label className="grid gap-3 text-sm">Grain size <output>{size}px</output><input aria-label="Grain size" type="range" min="90" max="360" step="10" value={size} onChange={event=>setSize(Number(event.target.value))}/></label>
    </div>
    <p aria-live="polite" className="text-sm text-muted-foreground">Your setting: {intensity}% intensity, {size}px grain size. Changes here do not alter the saved app-wide preset.</p>
    <div className="flex gap-3"><Button variant="outline" onClick={()=>{setIntensity(20);setSize(200);}}>Current landing setting</Button><Button variant="outline" onClick={()=>{setIntensity(22);setSize(200);}}>Stronger preview</Button></div>
  </main>;
}

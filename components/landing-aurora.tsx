"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { getShaderColorFromString, ShaderMount } from "@paper-design/shaders";
import { WORKSPACE_AURORA_COLORS } from "@/lib/workspace-palette";

// Aurora sky (D-207, D-210): a dark night sky where the headline floats; low down, behind the demo, two
// thin, distant aurora ribbons gently rising from the left, light streaming up from their lower edges in soft bands.
// Output is premultiplied alpha, so the page stays dark wherever the light is faint.
const SKY = `#version 300 es
precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec4 u_low;
uniform vec4 u_body;
uniform vec4 u_ridge;
uniform vec4 u_rays;
uniform vec4 u_highlight;
out vec4 fragColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= .5; }
  return v;
}
// The sweep (D-209): one ribbon rising from the bottom-left and curling up towards the top-right, with slow waves.
float sweep(float x, float t, float base, float rise, float seed) {
  float wave = .028 * sin(x * 14. + t * .45 + seed) + .035 * (fbm(vec2(x * 4. + seed, t * .06)) - .5);
  return base + rise * smoothstep(-.05, 1., x) + wave;
}
vec4 layer(vec2 uv, float t, float base, float rise, float seed) {
  float y = uv.y;
  float x = uv.x + .022 * sin(uv.y * 14. + t * .4 + seed);     // curtain folds, small and distant
  float hem = sweep(x, t, base, rise, seed);
  float d = y - hem;                                           // above the ribbon's lower edge
  // Soft bands under slow drifting clouds (D-208): cloudy and faded, not shiny.
  float rays = .72 + .4 * fbm(vec2(x * 26. + t * .12 + seed, y * 2.2 - t * .07));
  float cloud = .45 + .75 * fbm(vec2(x * 5. + t * .035 + seed, y * 5.5 - t * .045));
  float pulse = .76 + .24 * sin(x * 5. - t * .9 + seed) * sin(t * .31 + seed);
  float body = d > 0. ? exp(-d / .1) : exp(d / .025);         // light streams up from the lower edge
  float edge = .18 * exp(-abs(d) * 32.);                       // a soft glow along the edge
  float bright = (body + edge) * rays * (.75 + .5 * cloud) * (.9 + .1 * pulse);
  float h = clamp(d / .16, 0., 1.);
  vec3 col = mix(u_low.rgb, u_ridge.rgb, smoothstep(-.03, .01, d)); // orange below, red at the edge
  col = mix(col, u_body.rgb, smoothstep(.1, .5, h));
  col = mix(col, u_rays.rgb, smoothstep(.5, 1., h));          // pink, then blue at the top
  col = mix(col, u_highlight.rgb, .48 * exp(-abs(d) * 24.));
  return vec4(col * bright, bright);
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  uv.y += .035;
  float t = u_time;
  // Zoomed out (D-210): two thin, distant ribbons low in the sky, behind the demo, gently rising from the left.
  vec4 back = layer(vec2(uv.x * .95 + .04, uv.y), t * .7, .3, .14, 9.3) * .5;
  vec4 front = layer(uv, t, .18, .2, 2.1);
  float low = smoothstep(.62, .4, uv.y);
  float s = (back.a + front.a) * low;
  float alpha = 1. - exp(-s * 5.);
  vec3 rgb = (back.rgb + front.rgb) * low * (alpha / max(s, 1e-4));
  rgb = mix(rgb, vec3(1.), .1 * pow(alpha, 4.));
  fragColor = vec4(rgb, alpha);
}`;

// The supplied Lovable stops: light blue, blue, pink, red and orange.
const [blueSoft, blue, pink, red, orange] = WORKSPACE_AURORA_COLORS.map(getShaderColorFromString);

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (onChange: () => void) => {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/**
 * The hero's sky (D-207): one aurora canvas from the top of the page to the bottom of the demo tablet, wrapped in
 * a dark CSS fallback and static grain.
 * Still frame with reduced motion.
 */
export function LandingAurora({ reflection = false }: { reflection?: boolean }) {
  const still = useSyncExternalStore(subscribeMotion, () => matchMedia(REDUCED).matches, () => false);
  const surface=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const element=surface.current!;
    let shader:ShaderMount|undefined;
    const mount=()=>{
      shader?.dispose();shader=undefined;
      try {
        // Mount synchronously: the React shader wrapper can finish initializing after navigation cleanup.
        shader=new ShaderMount(element,SKY,{u_low:orange,u_body:pink,u_ridge:red,u_rays:blue,u_highlight:blueSoft},undefined,still?0:3,18000,1,reflection?180000:1400000);
        element.dataset.shader="ready";
      } catch {element.replaceChildren();element.dataset.shader="fallback";}
    };
    const lost=(event:Event)=>{event.preventDefault();element.dataset.shader="fallback";};
    const resume=(event:PageTransitionEvent)=>{if(event.persisted)mount();};
    element.addEventListener("webglcontextlost",lost,true);
    element.addEventListener("webglcontextrestored",mount,true);
    window.addEventListener("pageshow",resume);
    mount();
    return ()=>{
      element.removeEventListener("webglcontextlost",lost,true);
      element.removeEventListener("webglcontextrestored",mount,true);
      window.removeEventListener("pageshow",resume);
      shader?.dispose();
    };
  },[reflection,still]);
  return <div className={reflection ? "landing-rim-light" : "landing-sky"} aria-hidden>
    <div ref={surface} className="landing-sky-canvas"/>
    <span className="landing-grain"/>
  </div>;
}

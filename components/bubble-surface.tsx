"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { BUBBLE_CONTROLS, BUBBLE_FLOW_SPEED, bubbleResolution } from "@/lib/bubble-config";
import { WORKSPACE_MESH_COLORS } from "@/lib/workspace-palette";

// Brand gradient round the hue wheel for the shader's tint: coral, orange, peach, light blue, blue, pink.
const [SOFT, BLUE, PINK, CORAL, ORANGE, PEACH] = WORKSPACE_MESH_COLORS;
const BRAND_HUES = [CORAL, ORANGE, PEACH, SOFT, BLUE, PINK];

type Engine = { setStill: (still: boolean) => void; dispose: () => void };

export default function BubbleSurface({ still, onReady }: { still: boolean; onReady: (ready: boolean) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const preference = useRef(still);
  useEffect(() => { preference.current = still; engine.current?.setStill(still); }, [still]);
  useEffect(() => {
    const element = canvas.current!, host = element.parentElement!;
    const abort = new AbortController();
    let cancelled = false;
    async function mount() {
      const sources = await Promise.all(["bubble.vert", "bubble.frag", "bubble-dof.vert", "bubble-dof.frag"].map(async name => {
        const response = await fetch(`/shaders/${name}.glsl`, { signal: abort.signal });
        if (!response.ok) throw new Error(`Couldn't load ${name}`);
        return response.text();
      }));
      if (cancelled) return;
      const context = element.getContext("webgl2", { alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: "low-power" });
      if (!context) throw new Error("WebGL2 unavailable");
      const renderer = new THREE.WebGLRenderer({ canvas: element, context, alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: "low-power" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(new THREE.Color(0, 0, 0), 0);
      renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
        throw new Error([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].filter(Boolean).join("\n"));
      };
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 10);
      camera.position.z = 4;
      const scene = new THREE.Scene();
      const uniforms = Object.fromEntries(Object.entries(BUBBLE_CONTROLS).map(([name, value]) => [name, { value: Array.isArray(value) ? new THREE.Vector2(...value) : value }]));
      Object.assign(uniforms, { uTime: { value: 18 }, uBrand: { value: BRAND_HUES.map(color => new THREE.Color(color)) } });
      const material = new THREE.ShaderMaterial({ vertexShader: sources[0], fragmentShader: sources[1], uniforms, glslVersion: THREE.GLSL3, blending: THREE.NoBlending, depthWrite: true });
      const geometry = new THREE.SphereGeometry(1, 128, 96);
      scene.add(new THREE.Mesh(geometry, material));
      const target = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType), depthBuffer: true });
      const postScene = new THREE.Scene(), postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const postUniforms = {
        uColor: { value: target.texture }, uDepth: { value: target.depthTexture }, uResolution: { value: new THREE.Vector2() },
        uInverseProjection: { value: camera.projectionMatrixInverse }, uNear: { value: camera.near }, uFar: { value: camera.far },
        uFocalDistance: { value: BUBBLE_CONTROLS.uFocalDistance }, uBlurRadius: { value: BUBBLE_CONTROLS.uBlurRadius }, uFocalSharpness: { value: BUBBLE_CONTROLS.uFocalSharpness }, uEdgeBlur: { value: BUBBLE_CONTROLS.uEdgeBlur },
      };
      const postMaterial = new THREE.ShaderMaterial({ vertexShader: sources[2], fragmentShader: sources[3], uniforms: postUniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
      const quad = new THREE.PlaneGeometry(2, 2);
      postScene.add(new THREE.Mesh(quad, postMaterial));
      let frame = 0, last = 0, time = 18, frames = 0, stopped = preference.current, disposed = false, contextLost = false;
      const draw = () => {
        uniforms.uTime.value = time;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCamera);
        element.dataset.frame = String(++frames);
      };
      const tick = (now: number) => {
        frame = 0;
        if (disposed || stopped || contextLost || document.hidden) return;
        if (!last || now - last >= 1000 / 24) {
          time += last ? Math.min((now - last) / 1000, 0.1) * BUBBLE_FLOW_SPEED : 0;
          last = now;
          draw();
        }
        frame = requestAnimationFrame(tick);
      };
      const play = () => {
        cancelAnimationFrame(frame); frame = 0; last = 0;
        if (!stopped && !document.hidden && !disposed && !contextLost) frame = requestAnimationFrame(tick);
      };
      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        if (!width || !height) return;
        const resolution = bubbleResolution(width, height, devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches);
        renderer.setSize(resolution.width, resolution.height, false);
        target.setSize(resolution.width, resolution.height);
        postUniforms.uResolution.value.set(resolution.width, resolution.height);
        // Crop a true sphere's upper cap, rather than flattening its geometry to draw an ellipse.
        const full = width * 1.9;
        const radius = full / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.sqrt(15));
        camera.setViewOffset(full, full, (full - width) / 2, full / 2 - radius - height * 0.04, width, height);
        camera.updateProjectionMatrix();
        draw();
      };
      const observer = new ResizeObserver(resize);
      const loseContext = (event: Event) => { event.preventDefault(); contextLost = true; cancelAnimationFrame(frame); onReady(false); };
      const restoreContext = () => { contextLost = false; resize(); onReady(true); play(); };
      const dispose = () => {
        disposed = true; cancelAnimationFrame(frame); observer.disconnect();
        document.removeEventListener("visibilitychange", play);
        element.removeEventListener("webglcontextlost", loseContext);
        element.removeEventListener("webglcontextrestored", restoreContext);
        // Next can retain this canvas across navigation; losing its context poisons the next mount.
        target.dispose(); target.depthTexture?.dispose(); geometry.dispose(); quad.dispose(); material.dispose(); postMaterial.dispose(); renderer.dispose();
      };
      engine.current = { setStill: value => { stopped = value; play(); }, dispose };
      try { resize(); } catch (error) { dispose(); engine.current = null; throw error; }
      if (cancelled) return dispose();
      observer.observe(host);
      document.addEventListener("visibilitychange", play);
      element.addEventListener("webglcontextlost", loseContext);
      element.addEventListener("webglcontextrestored", restoreContext);
      onReady(true);
      play();
    }
    void mount().catch(error => {
      if (!cancelled) { element.dataset.error = error instanceof Error ? error.message : "WebGL unavailable"; onReady(false); }
    });
    return () => { cancelled = true; abort.abort(); engine.current?.dispose(); engine.current = null; };
  }, [onReady]);
  return <canvas ref={canvas} className="absolute inset-0 size-full" data-bubble-renderer="three" />;
}

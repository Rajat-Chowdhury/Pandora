"use client";

import { useEffect, useRef, useState } from "react";
import type { ColorTokenGroup } from "@/lib/color-tokens";

type Layer = { title: string; groups: ColorTokenGroup[] };
type Reading = { hex: string; contrast?: number; on: string };

const isShadow = (name: string) => /shadow|edge/.test(name);
const isText = (group: string, name: string) => group === "Text & marks" || /-fg$/.test(name);
// Text tokens are measured on the background they are made for: their own -bg pair, inverse, or the canvas.
const backdrop = (name: string) => (name === "--color-on-inverse" ? "--color-inverse" : name.endsWith("-fg") ? name.replace(/-fg$/, "-bg") : "--color-canvas");
const reference = (value: string) => value.match(/^var\((--[\w-]+)\)$/)?.[1];

// Reads one composited pixel, so lab(), oklch() and color-mix() values all come back as sRGB bytes.
function pixel(context: CanvasRenderingContext2D, fill: string, under?: string) {
  context.clearRect(0, 0, 1, 1);
  if (under) { context.fillStyle = under; context.fillRect(0, 0, 1, 1); }
  context.fillStyle = fill;
  context.fillRect(0, 0, 1, 1);
  return context.getImageData(0, 0, 1, 1).data;
}
const hex = (bytes: ArrayLike<number>, alpha = true) => "#" + Array.from(bytes).slice(0, alpha && bytes[3] < 255 ? 4 : 3).map((b) => b.toString(16).padStart(2, "0")).join("");
const luminance = (bytes: ArrayLike<number>) => {
  const [r, g, b] = Array.from(bytes).slice(0, 3).map((v) => v / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

function Swatch({ group, name, value, note, reading }: { group: string; name: string; value: string; note?: string; reading?: Reading }) {
  const ref = reference(value);
  const contrast = reading?.contrast;
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-xl border p-2">
      <span data-token={name} className="size-10 shrink-0 rounded-lg border" style={isShadow(name) ? { background: "var(--color-surface)", boxShadow: `var(${name})` } : { background: `var(${name})` }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[11px]">{name}</span>
        <span className="block truncate font-mono text-[11px] text-ink-muted">
          {ref ? `→ ${ref}` : value.length > 40 ? `${value.slice(0, 40)}…` : value}
          {reading?.hex && !isShadow(name) ? ` • ${reading.hex}` : ""}
          {note ? ` · ${note}` : ""}
        </span>
      </span>
      {isText(group, name) && contrast !== undefined && (
        <span className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px]" title={`Contrast on ${reading?.on}`}>
          {contrast.toFixed(1)}:1 {contrast >= 4.5 ? "AA" : contrast >= 3 ? "AA large" : "Fail"}
        </span>
      )}
    </li>
  );
}

/** Three-layer colour reference, generated from app/colors.css; hexes and contrast are read from the live page. */
export function ColorTokenShowcase({ layers }: { layers: Layer[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [readings, setReadings] = useState<Record<string, Reading>>({});
  useEffect(() => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!root.current || !context) return;
    const style = getComputedStyle(root.current);
    // Relative colour syntax splits a colour into exact opaque RGB and its alpha, which a premultiplied canvas pixel would round.
    const probe = root.current.appendChild(document.createElement("span"));
    const resolve = (css: string) => { probe.style.color = css; return getComputedStyle(probe).color; };
    const next: Record<string, Reading> = {};
    for (const swatch of root.current.querySelectorAll<HTMLElement>("[data-token]")) {
      const name = swatch.dataset.token!;
      const { backgroundColor: fill, backgroundImage } = getComputedStyle(swatch);
      if (backgroundImage !== "none" || !pixel(context, fill)[3]) continue;
      const rgb = pixel(context, resolve(`rgb(from ${fill} r g b)`));
      const alpha = pixel(context, resolve(`rgb(from ${fill} calc(alpha * 255) 0 0)`))[0];
      const on = backdrop(name);
      const under = style.getPropertyValue(on).trim() || style.getPropertyValue("--color-canvas").trim();
      const text = luminance(pixel(context, fill, under)), base = luminance(pixel(context, under));
      next[name] = { hex: hex([...Array.from(rgb).slice(0, 3), alpha]), on, contrast: (Math.max(text, base) + 0.05) / (Math.min(text, base) + 0.05) };
    }
    probe.remove();
    setReadings(next);
  }, []);
  return (
    <div ref={root} className="space-y-12">
      {layers.map((layer) => (
        <section key={layer.title} aria-label={layer.title}>
          <h3 className="mb-4 text-2xl">{layer.title}</h3>
          <div className="space-y-8">
            {layer.groups.map((group) => (
              <div key={layer.title + group.title} className={group.scope === ".landing" ? "landing" : undefined}>
                <h4 className="font-mono text-[11px] uppercase tracking-[0.04em] text-ink-muted">{group.title}</h4>
                {group.note && <p className="mt-1 text-xs text-ink-muted">{group.note}</p>}
                {layer.title.includes("Primitives") && !group.title.includes("&") && group.title !== "third-party" ? (
                  <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
                    {group.tokens.map((token) => (
                      <li key={token.name} className="min-w-0 space-y-1">
                        <span data-token={token.name} className="block h-12 rounded-lg border" style={{ background: `var(${token.name})` }} />
                        <span className="block truncate font-mono text-[11px]">{token.name.split("-").pop()}</span>
                        <span className="block truncate font-mono text-[10px] text-ink-muted">{readings[token.name]?.hex}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2 [&>li]:min-w-0">
                    {group.tokens.map((token) => <Swatch key={token.name} group={group.title} {...token} reading={readings[token.name]} />)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

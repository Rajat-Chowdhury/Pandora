import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// The link preview for Pandora (D-333): the landing hero on the dark canvas, in its own fonts. Built once at deploy.
export const alt = "Pandora: everything you noticed, finally in one place.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Google serves TTF to a request without a browser user agent, which is what ImageResponse can read.
async function font(family: string, query: string) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}:${query}&display=swap`)).text();
  const url = css.match(/src: url\((.+?)\) format/)?.[1];
  if (!url) throw new Error(`No font file for ${family}`);
  return (await fetch(url)).arrayBuffer();
}

const BRAND = "linear-gradient(90deg, #2483FF, #82BCFF, #FF66F4, #FF3029, #FE7B02, #F7C9B6)";
// A few nodes and edges, echoing the graph on the landing page.
const NODES = [[980, 120, 10, "#82BCFF"], [1100, 230, 7, "#FF66F4"], [900, 290, 8, "#FE7B02"], [1060, 420, 11, "#2483FF"], [940, 520, 6, "#FF3029"], [1140, 540, 7, "#82BCFF"]] as const;
const EDGES = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5]] as const;

export default async function Image() {
  const [manrope, serif, icon] = await Promise.all([
    font("Manrope", "wght@700"),
    font("Instrument+Serif", "ital@1"),
    readFile(join(process.cwd(), "public/icon-512.png")),
  ]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#121211", color: "#F4F2EE", fontFamily: "Manrope" }}>
        {/* Soft brand light, like the landing aurora */}
        <div style={{ position: "absolute", inset: 0, display: "flex", background: "radial-gradient(circle at 88% 18%, rgba(36,131,255,0.28), transparent 42%), radial-gradient(circle at 78% 88%, rgba(255,102,244,0.20), transparent 40%), radial-gradient(circle at 100% 60%, rgba(254,123,2,0.16), transparent 38%)" }} />
        <svg width="1200" height="630" style={{ position: "absolute", inset: 0 }}>
          {EDGES.map(([a, b], i) => <line key={i} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} stroke="rgba(244,242,238,0.16)" strokeWidth="2" />)}
          {NODES.map(([x, y, r, c], i) => <circle key={i} cx={x} cy={y} r={r} fill={c} />)}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", width: 860 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img */}
            <img src={`data:image/png;base64,${icon.toString("base64")}`} width={64} height={64} style={{ borderRadius: 16 }} alt="" />
            <span style={{ fontSize: 40, letterSpacing: -0.5 }}>Pandora</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 76, lineHeight: 1.05, letterSpacing: -2 }}>Everything you noticed,</span>
            <span style={{ fontFamily: "Instrument Serif", fontStyle: "italic", fontSize: 92, lineHeight: 1.05, backgroundImage: BRAND, backgroundClip: "text", color: "transparent" }}>finally in one place.</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <span style={{ fontSize: 28, color: "rgba(244,242,238,0.66)", lineHeight: 1.35 }}>Save design inspiration. AI tags it, and a graph brings it back when the next brief lands.</span>
            <div style={{ display: "flex", width: 220, height: 6, borderRadius: 3, backgroundImage: BRAND }} />
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Manrope", data: manrope, weight: 700 }, { name: "Instrument Serif", data: serif, style: "italic" }] },
  );
}

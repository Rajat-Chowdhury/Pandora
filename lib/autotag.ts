import { slugifyTagPath } from "./tags";

// Known design sources → tag paths. Matched on the host or any parent domain.
const DOMAINS: Record<string, string[]> = {
  "magicui.design": ["components/react", "motion"],
  "ui.aceternity.com": ["components/react", "motion"],
  "ui.shadcn.com": ["components/react", "design-systems"],
  "reactbits.dev": ["components/react", "motion"],
  "originui.com": ["components/react"],
  "motion-primitives.com": ["components/react", "motion"],
  "21st.dev": ["components/react"],
  "uiverse.io": ["components/css"],
  "hyperui.dev": ["components/tailwind"],
  "flowbite.com": ["components/tailwind"],
  "daisyui.com": ["components/tailwind"],
  "tailwindcss.com": ["components/tailwind"],
  "animata.design": ["components/react", "motion"],
  "cult-ui.com": ["components/react"],
  "kokonutui.com": ["components/react"],
  "dribbble.com": ["inspiration/shots"],
  "behance.net": ["inspiration/case-studies"],
  "mobbin.com": ["inspiration/mobile"],
  "godly.website": ["inspiration/websites"],
  "awwwards.com": ["inspiration/websites"],
  "land-book.com": ["inspiration/websites"],
  "siteinspire.com": ["inspiration/websites"],
  "lapa.ninja": ["inspiration/websites"],
  "onepagelove.com": ["inspiration/websites"],
  "refero.design": ["inspiration/ui"],
  "savee.it": ["inspiration/moodboards"],
  "cosmos.so": ["inspiration/moodboards"],
  "pinterest.com": ["inspiration/moodboards"],
  "codepen.io": ["code/snippets"],
  "github.com": ["code/repos"],
  "rive.app": ["motion/rive"],
  "lottiefiles.com": ["motion/lottie"],
  "gsap.com": ["motion/gsap"],
  "motion.dev": ["motion/libraries"],
  "spline.design": ["3d/spline"],
  "threejs.org": ["3d/three-js"],
  "fonts.google.com": ["typography/fonts"],
  "fontshare.com": ["typography/fonts"],
  "typewolf.com": ["typography"],
  "coolors.co": ["color/palettes"],
  "realtimecolors.com": ["color/palettes"],
  "lucide.dev": ["icons"],
  "phosphoricons.com": ["icons"],
  "figma.com": ["figma"],
  "x.com": ["social/x"],
  "instagram.com": ["social/instagram"],
  "youtube.com": ["video"],
};

export type PageInfo = { host: string; title?: string; description?: string; keywords?: string[] };

/** Up to `max` tag suggestions for a page. Suggestions only — the UI never applies them without a click (FR-15). */
export function suggestTags(page: PageInfo, existing: string[], max = 5): string[] {
  const out = new Set<string>();
  const host = page.host.toLowerCase().replace(/^www\./, "");

  const domain = Object.keys(DOMAINS).find((d) => host === d || host.endsWith(`.${d}`));
  if (domain) DOMAINS[domain].forEach((t) => out.add(t));

  const text = ` ${[page.title, page.description, ...(page.keywords ?? [])].join(" ").toLowerCase()} `;
  for (const path of existing) {
    const leaf = path.split("/").pop()!;
    if (leaf.length < 3) continue;
    const words = leaf.replace(/s$/, "").replace(/-/g, "[\\s-]?"); // singular stem, so "animation(s)" both match
    if (new RegExp(`[^a-z0-9]${words}s?[^a-z0-9]`).test(text)) out.add(path);
  }

  for (const kw of page.keywords ?? []) {
    const slug = slugifyTagPath(kw.replace(/\//g, " "));
    if (slug.length >= 3 && slug.length <= 24 && ![...out].some((t) => t.split("/").includes(slug))) out.add(slug);
  }

  return [...out].slice(0, max);
}

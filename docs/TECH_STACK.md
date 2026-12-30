# Pandora — Tech Stack

Rule: **public, maintained libraries over custom code; nothing added "for later".** Pin exact versions at scaffold time.

| Layer | Choice | Why | Rejected |
|---|---|---|---|
| Framework | **Next.js (App Router, latest stable) + React 19 + TypeScript** | Your requirement; server routes for metadata fetching; Vercel deploy | — |
| Styling | **Tailwind CSS v4** | Lovable system is Tailwind-based; CSS-first tokens via `@theme` | CSS modules |
| Components | **shadcn/ui (Radix primitives)** | Same foundation as Lovable; we own the code; accessible by default | MUI, Chakra |
| Icons | **lucide-react** | Explicit user choice, D-37; https://lucide.dev/icons/. Single icon family, default 2px stroke, accessible labels for icon-only actions | Additional icon libraries |
| Backend | **Neon** — Postgres, Data API, Object Storage (D-438) | Same Postgres rules and queries as before; free tier sleeps and wakes by itself instead of pausing | Supabase (paused when idle), Cloudflare D1 (would need a rewrite) |
| Auth | **Better Auth** in the app — Google + GitHub + Dribbble OAuth (D-348, D-438); no email/password | Self-hosted, supports Dribbble, keeps account ids | Neon managed auth (no custom OAuth) |
| Graph | **react-force-graph-2d** (d3-force on canvas) | Closest to Obsidian's look/feel; custom node painting; handles thousands of nodes | sigma.js (WebGL, heavier API), React Flow (not force-directed), cytoscape |
| Fuzzy search | **Fuse.js** (client-side) | All nodes are already in memory for the graph | Postgres FTS — `shortcut:` revisit past ~10k items |
| Metadata fetch | **open-graph-scraper** on HTML fetched by `lib/safe-fetch.ts` (undici + SSRF guard), in server actions (D-40/D-41) | Maintained, handles og/twitter/meta tags | Hand-rolled regex |
| Mesh gradient + grain | **@paper-design/shaders-react 0.0.81** (`StaticMeshGradient`) | D-50: library mesh in workspace, full colour when empty, faint 10% with items; lazy-loaded, static, pixel-capped, CSS fallback. Future landing treatment remains separate | Hand-written shader; CSS-only workspace approximation superseded |
| Footer soap film | **Three.js 0.186.1**, GLSL3 ShaderMaterial, sphere + colour/depth target | D-252: true spherical projection, front/far film optics and depth blur; lazy, pixel/FPS capped, CSS fallback. No React Three Fiber dependency | Paper analytic dome superseded for the footer only |
| ASCII renderer | **Custom ~60-line canvas util** | Tiny: sample image → luminance → char ramp. No good maintained lib | aalib.js (abandoned) |
| Motion | **GSAP 3.15.0** + CSS for simple states | D-46; user chose GSAPify as reference. Dock entrances use GSAP core + matchMedia cleanup; see `MOTION.md` | Previously planned `motion`; do not add it for these interactions |
| LLM tagging (Phase 7) | **Pandora AI only since D-445**; own AI connects through MCP (docs/MCP.md). Historical: **The user's own AI** (D-64): OpenRouter via OAuth PKCE, or a pasted Gemini/OpenAI/Anthropic key. `@anthropic-ai/sdk` for Claude; plain `fetch` for the others. Keys sealed with AES-256-GCM under `AI_KEY_SECRET` (D-70) | Pandora pays for no AI (D-69); one SDK only where it earns its place | Pandora-held key, Supabase Vault, OpenAI/Gemini SDKs |
| Image processing | **sharp** (already shipped with Next) | og:image → 640px WebP thumbnails | |
| URL state | **nuqs** | Type-safe search-param state for filters | hand-rolled `useSearchParams` |
| Profile pictures | **@dicebear/core 10 + @dicebear/styles** (`voxel-art`, `voxel-bot`, CC0) | User choice, D-196. Drawn on the server at `/avatar/<style>/<seed>` so the ~160 KB style data never ships to the browser | Hand-drawn SVG set |
| Toasts | **sonner** (shadcn) | Undo-delete, import progress | |
| PWA | `app/manifest.ts` (built-in) + minimal service worker | Web Share Target needs manifest; keep SW tiny | next-pwa (unmaintained) |
| Fonts | **Geist Sans + Geist Mono** (`next/font/google`), **AV Estiana** (`next/font/local`, licence pending Q-08; fallback Fraunces) | D-23 | Camera Plain (paid) |
| Tests | **Vitest** for pure logic (tag tree, URL normalise, tag guardrails, ASCII mapping); **Playwright** one smoke test of add → find | Test what can break, not everything | Jest |
| Lint/format | ESLint (next config) + Prettier | | Biome (fine, but default is simpler) |
| Hosting | **Vercel** | Native Next.js; Analytics | |

## Data model (Neon / Postgres)

```sql
items (
  id uuid pk, user_id uuid fk auth.users,
  url text, url_normalized text,          -- unique (user_id, url_normalized)
  title text, description text, note text,
  site_name text, favicon_url text,
  thumb_path text,                         -- path in the `thumbs` bucket; null => generated placeholder
  created_at timestamptz
)

tags (
  id uuid pk, user_id uuid,
  path text,                               -- 'components/buttons/animated'; unique (user_id, path); lowercase slug segments (DB check)
  color text                               -- only set on root tags; children derive shade
)

item_tags (item_id fk, tag_id fk, position int, pk (item_id, tag_id))   -- position 0 = primary colour
item_links (source_id fk, target_id fk, pk (source_id, target_id), check source_id < target_id)   -- undirected, stored once
profiles (id → auth.users, display_name, avatar, interests[], onboarded_at)  -- own row only (D-196)
```

- Parent tags are **derived from `path`** — inserting `a/b/c` upserts `a`, `a/b`, `a/b/c`. No `parent_id` column to keep in sync.
- RLS: `user_id = auth.uid()` on items/tags; join tables check that **both** sides belong to the caller.
- Source of truth: `db/migrations/` (setup: `docs/NEON_SETUP.md`).
- Storage bucket `thumbs/` — public read, path `{user_id}/{item_id}.webp`.

## Graph shape (client)

```
nodes: items ∪ tag paths
edges: tag-parent → tag-child   (tree)
       leaf-tag    → item        (membership)
       item        ↔ item        (manual link, dashed)
```

## Skills / agent tooling

| Skill | Status on this machine | Use |
|---|---|---|
| `frontend-design` | ✅ installed | Distinctive UI, avoid templated look |
| `ponytail` | ✅ installed | Lean code |
| taste skill | ❌ **not installed** | Install before Phase 2 |
| web-design-guidelines (Vercel Web Interface Guidelines) | ❌ **not installed** | Install before Phase 2; run as review gate |

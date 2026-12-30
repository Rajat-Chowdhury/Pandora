# AGENTS.md — Pandora

Instructions for any AI agent (Claude Code, Cursor, Codex…) working in this repo.

## What this is
A dark, Obsidian-style **graph of design inspirations**. Save a link, tag it with nested tags, and find it again visually.
Read before coding: `docs/REQUIREMENTS.md` → `docs/DECISIONS.md` → the relevant phase in `docs/IMPLEMENTATION_PLAN.md`.

## Hard rules
1. **Don't drift.** If a task needs something not in REQUIREMENTS or DECISIONS, stop and ask. Record the answer as a new `D-xx` entry in `docs/DECISIONS.md`.
2. **Dark neutral UI with deliberate workspace colour (D-43/D-49–D-51).** Paper’s static blue/pink/coral mesh, the supplied SVG mark and a pastel Add action are approved. Populated graphs have a flat dark canvas with no mesh; a layered coral/pink/blue dock glow appears only while canvas work is pending (D-110), including search and adding links (D-89/D-91: layered coral/pink/blue SVG peaks move vertically in place; glow enters 400ms after the card). Content retains its tag/thumbnail colours. Use tokens in `docs/DESIGN_SYSTEM.md`, `app/globals.css` and `lib/workspace-palette.ts`, never raw hex in components. These decisions supersede the original colourless-canvas restriction.
3. **Dark mode only.** Don't add theme switching.
4. **Lean code (ponytail).** Do the smallest complete change. Prefer public, maintained libraries over custom code, and an installed dependency over a new one. Add no abstraction "for later". Mark a known limit with `// shortcut: <limit>, <when to upgrade>`.
5. **Accessibility isn't optional.** Every interactive element is keyboard reachable with a visible focus ring. Respect `prefers-reduced-motion`. The grid view must stay feature-equivalent to the graph.
6. **Security.** RLS on every table. The metadata fetcher keeps its SSRF guard, timeout and size cap. No service-role key in client code.
7. **Test what can break.** Pure logic in `lib/` (url, tags, safe-fetch, graph, ascii) gets Vitest tests. UI gets the Playwright smoke test.

## Stack
Next.js (App Router) · React 19 · TypeScript · Tailwind v4 · shadcn/ui (Radix) · Neon (Postgres, Data API, Object Storage) · Better Auth · react-force-graph-2d · Fuse.js · nuqs · GSAP · @paper-design/shaders-react · Vitest · Playwright · Vercel.
Details and the reason for each choice: `docs/TECH_STACK.md`.

## Layout (target)
```
app/
  (marketing)/page.tsx       landing
  (app)/app/page.tsx         graph + grid (view in URL)
  (app)/app/actions.ts       previewLink / saveItem server actions (SSRF-safe fetch)
  share/route.ts             PWA share-target → /app?add=…
  manifest.ts
components/ui/               shadcn (generated, edit freely)
components/                  app components
lib/  url.ts tags.ts safe-fetch.ts link-preview.ts graph.ts ascii.ts auth.ts db.ts thumbs.ts
db/base.sql, db/migrations/, db/migrate.mjs
docs/
```

## Commands
```
npm run dev       # local
npm test          # vitest + playwright smoke
npm run lint
```

## Skills to use
- `frontend-design` and the **taste** skill for UI work, to avoid a generic AI look
- **web-design-guidelines** as a review gate before merging UI
- `ponytail` for all code

## Definition of done
Lint and tests pass. Keyboard path works. Reduced motion is checked. Docs are updated if a decision changed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

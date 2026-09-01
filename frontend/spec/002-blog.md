# Spec 002 — Minimal blog with LLM-share affordances

**Status:** Draft v2 — awaiting human review
**Commits:** Human only. Commit reference column is filled in by the human after each review.
**Created:** 2026-09-01 · **Revised:** 2026-09-01 (real content wired in; BlogImage lightbox added; copy trigger icon-only, LLM links target raw md in new tab)

---

## Overall task

Add a minimal blog to the Polymarket Explorer frontend, built around the **three existing
posts** already in `src/content/blog/`:

- Content collection over `src/content/blog/**/*.{md,mdx}` (2 MDX posts with images, 1 raw-notes draft).
- Blog index at `/blog` (title, date, tags, description per post; newest first).
- Post pages at `/blog/<slug>` rendered as prose using the existing design system.
- A **`BlogImage` lightbox component** (path dictated by the posts' own imports):
  click a figure → overlay with translucent backdrop, close button, copy-image and
  download-image actions.
- Per-post: **back button**, **publish date**, and a **contents (TOC) section** —
  sticky on the right for wide screens, a floating expandable pill on mobile.
- A **"Copy page" dropdown** on post pages styled after the reference screenshot:
  Copy page as Markdown (for LLMs), View as Markdown, Open in ChatGPT, Open in Claude.
- A public raw-markdown route `/blog/<slug>.md` powering "View as Markdown" (and the copy action).

Constraints:

- Follow DESIGN.md strictly: token utilities only, accent budget respected, calm motion.
- Zero client framework JS — all interactivity (lightbox, TOC pill, dropdown, copy) via
  small vanilla `<script>` snippets. No new `astro-island`s.
- Strict typing (`astro check` clean) and JSDoc on every function, per frontend/AGENTS.md.

## Adjacent tasks (out of scope for this spec)

- RSS feed / sitemap entries for posts.
- Per-post OG image generation.
- Scrollspy (active-section highlight) in the TOC.
- Post series / related posts, search, comments.
- Migrating `ledger_v_api.md` from raw notes to a finished post (draft-only treatment here).
- Caption rich-text rendering (captions containing backticks render literally, not as code).
- Landing-page hero mention of the blog beyond the header link.

## Content inventory (as committed by the human)

| File                                         | Frontmatter                                                | Assets present | Ships?     |
| -------------------------------------------- | ---------------------------------------------------------- | -------------- | ---------- |
| `polymarket-ledger.mdx`                      | `title`, `date` 2026-08-10, `description`, `tags`          | 3/3 images     | yes        |
| `polymarket-insider-detection-framework.mdx` | `title`, `date` 2026-07-04, `description`, `tags`          | 3/3 images     | yes        |
| `ledger_v_api.md`                            | none — **minimal frontmatter to be added + `draft: true`** | n/a            | no (draft) |

The two MDX posts each import `BlogImage` from `../../components/BlogImage.astro` and use
it 2–3 times with props `src`, `alt`, and optional `caption` (string; backticks render literally).
All 6 referenced images exist under `src/assets/blog-images/<post-slug>/`.

## TODO

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                  | Commit                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| 1   | Content pipeline: `bun add @tailwindcss/typography @astrojs/mdx remark-math rehype-katex katex @astrojs/markdown-remark`; MDX integration + `unified()` math pipeline in config; `src/content.config.ts` (glob loader, schema: `title`/`date`/`description`/`tags`/`draft`); typography plugin wired to `--pm-*` tokens in `global.css`; add minimal frontmatter + `draft: true` to `ledger_v_api.md` | `9747773`                 |
| 2   | Shared chrome: quiet "Blog" link in the `BaseLayout.astro` header (next to theme toggle)                                                                                                                                                                                                                                                                                                              | `9747773`                 |
| 3   | Blog index `/blog`: cards (title, date, tag chips, description), drafts filtered, newest first, back link to `/` + **`BlogImage.astro` lightbox pulled forward** (content module graph compiles MDX even when only `/blog` builds)                                                                                                                                                                    | `9747773` + `80e60d6`     |
| 4   | Post page `/blog/[slug]`: back button to `/blog`, Merriweather title, date, tag chips, KaTeX stylesheet import, prose body with token-mapped styles, drafts 404                                                                                                                                                                                                                                       | `ff237af` + `82cc0ef`     |
| 5   | TOC: sticky right sidebar on xl screens; floating expandable pill on smaller screens; headings depth 2–3 with anchor links                                                                                                                                                                                                                                                                            | `97ffc1b`                 |
| 6   | LLM share: `/blog/[slug].md` raw endpoint + "Copy page" dropdown (Copy as Markdown, View as Markdown, Open in ChatGPT, Open in Claude) with vanilla `<details>` script                                                                                                                                                                                                                                | `de7a9a4`                 |
| 7   | Verification pass: `bunx astro check`, `bun format`, `bun run build`, visual pass light/dark + mobile                                                                                                                                                                                                                                                                                                 | human visual pass pending |

Execution is section by section; after each section the human reviews and commits
before the next section starts.

## Key decisions

- **Collection:** Astro content layer glob loader over `src/content/blog/**/*.{md,mdx}`;
  MDX integration enabled so the two `.mdx` posts (which import `BlogImage` and
  `astro:assets` images) compile. Slug = filename (collection id).
- **Math pipeline (discovered during Section 1):** both MDX posts use LaTeX math
  (`$...$` / `$$...$$`). Braces collide with MDX's JSX parser, so math must be parsed
  first: `remark-math` + `rehype-katex` via the classic `unified()` processor from
  `@astrojs/markdown-remark` (Astro 7's default Sätteri processor parses math nodes but
  ships no renderer). KaTeX stylesheet (`katex/dist/katex.min.css`) will be imported on
  the post page in the post-page section — until then math renders unstyled.
- **Frontmatter schema (zod):**
  - `title` — string, required
  - `date` — date, required (key chosen to match the human's existing posts; no renames)
  - `description` — string, required (index card + meta description)
  - `tags` — string array, optional (rendered as quiet grayscale chips)
  - `draft` — boolean, optional, default `false`; drafts are excluded from the index and
    the post route returns 404 for them; still schema-validated
- **`ledger_v_api.md`:** gets minimal frontmatter added (`title`, `date`, `description`,
  `draft: true`). Exact wording proposed during Section 1, reviewed by the human.
- **Rendering:** `render(post)` from `astro:content`; `headings` (depth 2–3) feed the TOC.
  Astro's built-in heading ids (GitHub-style slugs) are the anchor targets. Posts use
  numbered headings (`## 1. Introduction`, `### 4.3 Split and Merge trades`) — anchors
  keep the numbers, no renumbering.
- **Prose styling:** `@tailwindcss/typography` `prose` base, with the prose CSS custom
  properties remapped to `--pm-*` tokens (`--tw-prose-body` → `--pm-ink-muted`,
  headings → `--pm-ink`, hr/quotes/borders → `--pm-border`, code bg → `--pm-surface`)
  so light/dark follow the existing `.dark` class automatically. No hex in components.
  The remap must be unlayered (`html .prose`): the plugin emits its oklch defaults
  after the utilities layer, which beats anything in `@layer components`.
  Tables: `rehypeWrapTables` (astro.config.mjs) wraps each markdown table in a
  `.table-scroll` div (`overflow-x: auto`) — narrow tables fill the container
  (plugin `width: 100%`), wide tables scroll instead of stretching the article.
- **BlogImage lightbox:** `src/components/BlogImage.astro` with props `src` (`ImageMetadata`),
  `alt` (string), `caption` (string, optional).
  - Figure renders an optimized `astro:assets` image inside a `<button>` (cursor zoom-in).
  - Click opens a fixed overlay: translucent dark backdrop, centered image (capped to
    viewport), top-right close (X) button, action row with **Copy image** and
    **Download image**.
  - Copy image: `fetch` the image URL → blob → `navigator.clipboard.write([ClipboardItem])`;
    transient "Copied" state; graceful "Copy failed" state if the browser rejects the format.
  - Download image: native `<a download>` pointing at the image URL.
  - Close via X, backdrop click, or Escape. Page scroll locked while open.
  - One shared vanilla script per page (event delegation on data attributes) — safe with
    multiple images per post.
- **Copy page:** client script fetches `<slug>.md` (pathname with trailing slash stripped),
  writes via `navigator.clipboard.writeText`, shows a transient "Copied" state on the button.
- **Raw markdown route:** `src/pages/blog/[slug].md.ts` static endpoint; reconstructs
  frontmatter (`title`, `date`) + collection `body`, with leading `import` lines stripped
  (meaningless outside MDX). JSX component tags inside the body are left verbatim —
  acceptable for LLM consumption. Drafts return 404.
- **Dropdown:** native `<details>`/`<summary>` (no framework JS, no portal). Tiny script
  closes it on outside click / Escape. Positioned under the trigger, right-aligned,
  `surface` bg + `border` token, near-flat shadow per DESIGN.md §4.
- **LLM link targets** (markdown URL resolved client-side as `origin` + the
  endpoint path from `data-copy-page-url`, so dev and prod both work; no
  `#section` hash — LLMs read the clean raw markdown):
  - ChatGPT: `https://chatgpt.com/?q=` + URL-encoded prompt referencing the markdown URL; opens in a new tab
  - Claude: `https://claude.ai/new?q=` + URL-encoded prompt referencing the markdown URL; opens in a new tab
  - "View as Markdown" opens `<page-url>.md` in a new tab
- **Trigger:** icon-only button (copy glyph + chevron, no label text) with an
  sr-only "Copy page" label and a `title` tooltip.
- **Back buttons:** post page → "← All posts" (`/blog`); index → "← Home" (`/`).
  Shared header remains everywhere.
- **TOC layout:** article column + right rail on `xl:` (TOC `sticky`, top offset below the
  14-unit header). Below `xl:` a fixed bottom-right floating pill ("Contents") that expands
  a small panel of the same links. Both render from the same headings data.
- **Accent budget:** TOC links, back link, dropdown items, tag chips stay grayscale
  (`ink-muted`, hover `ink`); accent reserved for focus rings and hover affordances.
  Post body links: `ink` with underline, hover `accent`.

## Key constants

### Tokens in use (existing, unchanged)

| Token                     | Role in blog                                                    |
| ------------------------- | --------------------------------------------------------------- |
| `page`                    | page background                                                 |
| `surface`                 | dropdown menu, code blocks, TOC pill, lightbox chrome           |
| `border`                  | hairlines: card edges, menu border, article `hr`, figure border |
| `ink`                     | headings, article links, dropdown labels                        |
| `ink-muted`               | body copy (prose), descriptions, dates, TOC links, tag chips    |
| `ink-faint`               | micro-labels ("Published", figure captions)                     |
| `accent` / `accent-hover` | focus rings, link hover, trigger hover                          |
| `accent-soft`             | "Copied" confirmation chip background, if needed                |
| lightbox backdrop         | translucent black (`bg-black/70`), constant across modes        |

Fonts: Merriweather 700 for post titles (`font-display`); Inter for everything else.
Tabular numerals on dates.

### Routes & files

| Path                                  | Type       | Purpose                                   |
| ------------------------------------- | ---------- | ----------------------------------------- |
| `/blog`                               | page       | index, newest first, drafts filtered      |
| `/blog/<slug>`                        | page       | post, prose + TOC + share dropdown        |
| `/blog/<slug>.md`                     | endpoint   | raw markdown (frontmatter + body)         |
| `src/content.config.ts`               | config     | `blog` collection (glob loader, schema)   |
| `src/content/blog/*.md(x)`            | content    | 3 existing posts; slug = filename         |
| `src/assets/blog-images/<slug>/*.png` | assets     | 6 existing images, imported by MDX        |
| `src/components/BlogImage.astro`      | component  | lightbox figure (imported by posts)       |
| `src/pages/blog/index.astro`          | page       | blog index                                |
| `src/pages/blog/[slug]/index.astro`   | page       | post page (directory-format friendly)     |
| `src/pages/blog/[slug].md.ts`         | endpoint   | raw markdown response                     |
| `src/components/blog/*`               | components | post card, TOC, share dropdown, back link |

### External link templates

| Target  | Template                                                                                     |
| ------- | -------------------------------------------------------------------------------------------- |
| ChatGPT | `https://chatgpt.com/?q=` + `encodeURIComponent(prompt + markdown URL)`, opens in a new tab  |
| Claude  | `https://claude.ai/new?q=` + `encodeURIComponent(prompt + markdown URL)`, opens in a new tab |
| Raw md  | current pathname (trailing slash stripped) + `.md`                                           |

Prompt copy (both LLMs): "Read this page and answer my questions about it: <markdown URL>",
where the markdown URL is absolute (`origin + /blog/<slug>.md`) and never includes a
`#section` hash.

### Dates & tags

- `date` serialized ISO in frontmatter; displayed as `Aug 10, 2026`
  (`Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" })`).
- Index and post pages show the same formatted string.
- Tags: lowercase quiet chips (11–12px, uppercase, tracked, `border`, `ink-muted`),
  grayscale only.

## Verification checklist

- [ ] `bunx astro check` passes (0 errors / warnings / hints)
- [ ] `bun format` clean (`format:check` passes)
- [ ] `bun run build` succeeds (pages: `/`, `/dashboard`, `/blog`, 2 posts, 2 `.md` files)
- [ ] No client framework JS added (no new `astro-island`); lightbox, TOC, dropdown, copy are vanilla
- [ ] Both MDX posts render with all 5 `<Image>` figures; lightbox opens/closes (X, backdrop, Esc)
- [ ] Lightbox Copy image works (and fails gracefully if browser rejects format); Download works
- [ ] Copy button writes full markdown to clipboard; "Copied" state shows briefly
- [ ] `<slug>.md` serves valid standalone markdown (frontmatter + body, no `import` lines) in dev and build
- [ ] Open in ChatGPT / Claude open with the correct encoded page URL (dev URL in dev)
- [ ] TOC anchors scroll to correct sections; sticky on xl; floating pill below xl
- [ ] Back links: post → `/blog`, index → `/`
- [ ] Draft post excluded from index and 404s on direct visit
- [ ] Visual pass light/dark: prose follows theme, accent budget respected, no FOUC
- [ ] Mobile pass: floating pill does not overlap content; dropdown and lightbox fit viewport

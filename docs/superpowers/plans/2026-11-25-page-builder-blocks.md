# Page builder blocks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the wireframes' 15 page builder blocks, the shared media / section / tag pieces, six global content
types, a neutral `prose`-based styling base and a "Block library" demo page.

**Architecture:** Blocks are layouts with slots: `richText` for prose, `media` for images and video, plain fields
only for data. Every block follows the existing five-place pattern (schema, GROQ fragment, component, TypeGen,
search text). Content types are documents blocks reference; two of them (case study, announcement) get pages the
same way posts do.

**Tech Stack:** Sanity v6, React Router 8, Tailwind 4 + `@tailwindcss/typography`, Vitest with the in-memory GROQ
harness (`tests/support/memorySource.ts`).

**Spec:** `docs/superpowers/specs/2026-11-25-page-builder-blocks-design.md`

## Global Constraints

- Never stop, restart or bind ports 5173 and 3333 (the owner's `npm run dev`). Work in a git worktree on branch
  `page-builder-blocks`; dev checks on ports 5176+.
- TypeGen reads GROQ literals only; run `npm run typegen` after every schema change, then `npm run check`.
- Every block: schema in `sanity/schemaTypes/blocks/` listed in its `index.ts`; fragment listed in `blockFragment`
  (`app/lib/sanity/fragments.ts`); component in `app/components/blocks/index.ts`; search projection in
  `searchBlockFragment` (`app/lib/sanity/queries.ts`) and an entry in `BLOCK_TEXT` (`app/lib/search/records.ts`).
- Every block root carries `dataSanity()`, every slot `dataSanity('<field>')`; blocks work inside a global block.
- Values stored in the dataset are never renamed without the migration in Task 3.
- Breakpoints: Tailwind defaults; content width 1152px (`max-w-6xl`); mobile gutter 20px (`px-5`).
- Copy: UK English, no "funding"/"investing" mixing in demo copy; demo copy follows the wireframe placeholders.

## Review Focus

- A block with every optional field empty (no media, no items, no content) renders nothing broken: no empty
  `<section>` with padding only, no crash. Each block's test renders it with `{_type, _key}` only.
- A reference that doesn't resolve (deleted case study, unpublished testimonial, organisation with no logo) is
  skipped, never rendered as an empty card. Feed and picker tests include one dangling reference.
- A content feed on a page with no tags and no filters shows the newest items of its type, not nothing; with no
  matching items it hides (renders `null`).
- Stray stored values (an old `style: 'blockquote'`, an unknown `variant`) fall back to defaults through
  `pickOption`, never into class names. The vocabulary test feeds one stray value per option list.
- Organisations with `visibility` other than `listed` never show a name or logo anywhere (logo wall, feeds, search).

---

### Task 1: Workspace

**Files:** none in the repo.

- [ ] **Step 1:** `git worktree add <scratchpad>/pv-blocks -b page-builder-blocks`; `cp -cR node_modules` from the
  project into it; copy `.env` (untracked). Confirm `lsof -i :5173 -i :3333` still shows the owner's processes.
- [ ] **Step 2:** In the worktree run `npm run check`. Expected: all pass (baseline).

### Task 2: Styling fresh start and `prose` rich text

**Files:**
- Modify: `app/app.css` (replace fonts, colour tokens, `.prose-editorial`, `.rt-*` with neutral tokens and type
  scale), `app/components/RichText.tsx` (drop `SCALES`, `not-prose` renderers; `size: 'sm' | 'base' | 'lg'`),
  every component using `ink` / `paper` / `accent` / `blue` / `coral` / `font-serif` classes (`SiteHeader`,
  `SiteFooter`, `SearchDialog`, `SearchSnippet`, `Breadcrumbs`, `Buttons`, `PageBuilder`, routes)
- Modify: `package.json` (remove `@fontsource-variable/inter-tight`, `@fontsource/instrument-serif`)
- Test: `tests/richTextVocabulary.test.ts`, `tests/layout.test.ts`

**Interfaces:**
- Produces: tokens `--color-fg`, `--color-bg`, `--color-muted`, `--color-line`, `--color-surface-light`,
  `--color-surface-dark`; `--text-display`, `--text-h1`..`--text-h4`, `--text-lead`, `--text-small`,
  `--text-eyebrow` (Tailwind utilities `text-h1` etc.); class `eyebrow`. `RichText` props unchanged except
  `size?: 'sm' | 'base' | 'lg'` (default `base`) mapping to `prose-sm` / `prose` / `prose-lg`; wrapper class
  `prose max-w-none` plus `prose-invert` inside `[data-tone=dark]` (CSS, not a prop).

- [ ] **Step 1:** Test: `grep` of `app/` for `bg-ink|text-paper|accent|coral|font-serif|prose-editorial|rt-` finds
  nothing (a Vitest test reading the files). Run: fails.
- [ ] **Step 2:** Implement tokens, `prose` customisation (`.prose :where(h1){font-size:var(--text-h1)}` etc.),
  replace classes in components. Headings keep `id`s and heading-level logic.
- [ ] **Step 3:** `npm run check`. Expected: pass (update vocabulary-test CSS expectations to the new classes).
- [ ] **Step 4:** Commit `Style: neutral tokens and prose for all rich text`.

### Task 3: Rich text vocabulary trim and custom components

**Files:**
- Modify: `sanity/richTextOptions.ts` (TEXT_STYLES: normal, lead, small, eyebrow, h1-h4; LIST_TYPES: bullet,
  number; DECORATORS: strong, em, underline; ANNOTATIONS: link; BLOCK_TYPES: media, quote, stat, buttonGroup,
  embed, cardGrid; remove TEXT_COLORS, MARKER_COLORS, LINK_STYLES, CALLOUT_TONES, DIVIDER_STYLES)
- Create: `sanity/schemaTypes/objects/media.ts`, `objects/quote.ts`, `objects/stat.ts`, `objects/embed.ts`,
  `objects/cardGrid.ts` (shared by block and inline), `objects/sectionSettings.ts`
- Modify: `sanity/schemaTypes/richText.ts`, `objects/richTextObjects.ts` (remove callout, pullQuote, divider, video),
  `objects/link.ts` (drop link `style`), `sanity/schemaTypes/index.ts`
- Create: `app/components/Media.tsx`, `app/components/Quote.tsx`, `app/components/Stat.tsx`,
  `app/components/Embed.tsx`, `app/components/CardGrid.tsx` (layout only; data in Task 7)
- Modify: `app/components/RichText.tsx`, `app/lib/sanity/fragments.ts` (`mediaFragment`, `richTextFragment`),
  `app/lib/sanity/queries.ts` (`searchRichTextFragment`, `SITEMAP_QUERY` images via `media.image`),
  `app/lib/search/records.ts`, `app/lib/richtext.ts`
- Create: `migrations/wireframe-vocabulary/index.ts`, `migrations/wireframe-vocabulary/transform.ts`
- Modify: `scripts/seed.mjs` (content uses only the new vocabulary)
- Test: `tests/richTextVocabulary.test.ts`, `tests/migrations.test.ts`, `tests/searchRecords.test.ts`

**Interfaces:**
- Produces: `media` object `{kind: 'image'|'loop'|'embed', image: imageWithAlt, video: file, url: string,
  caption: string, display: imageDisplay}`; `<Media media={...} layout={ImageLayout} ratio?={ImageRatio}
  className?>`; `quote` `{quote, name, role, organisation}`; `stat` `{number, label, source}`; `embed`
  `{provider: 'teamtailor'|'video'|'other', url, fallbackLink: link, consentNote}`; `mediaFragment`.
  `transformRichText(value): value` in the migration's `transform.ts`.

- [ ] **Step 1:** Tests: migration `transformRichText` turns `{_type:'imageWithAlt'}` into
  `{_type:'media', kind:'image', image:{...}}`, `{_type:'video', url}` into `{_type:'media', kind:'embed', url}`,
  `{_type:'pullQuote', quote, attribution, role}` into `{_type:'quote', quote, name, role}`, `style:'blockquote'`
  into `'normal'`, strips marks `serif`, `caps`, `highlight`, `code`, `strike-through`, `sup`, `sub` and `color`
  markDefs, drops `callout` (body paragraphs kept) and `divider`; running it twice equals running it once.
  Vocabulary test: every BLOCK_TYPES member renders; stray values fall back. Run: fail.
- [ ] **Step 2:** Implement schema types, renderers, fragments, search text, migration, seed changes.
- [ ] **Step 3:** `npm run typegen && npm run check`. Expected: pass.
- [ ] **Step 4:** Commit `Rich text: wireframe vocabulary, media and custom components`.

### Task 4: Section wrapper and heading levels

**Files:**
- Create: `app/components/blocks/Section.tsx`
- Modify: `app/components/blocks/types.ts`, `app/components/blocks/TextBlock.tsx`, `sanity/schemaTypes/blocks/textBlock.ts`
  (add `width`, `settings`)
- Test: `tests/blocks.test.tsx` (new)

**Interfaces:**
- Produces: `<Section settings={...} dataSanity={string} defaultBackground?='white'|'light'|'dark'>` rendering
  `<section id={anchorId} data-tone>`, background and spacing classes; `sectionSettingsFragment`;
  `headingLevelFor(index): 1 | 2` (first block on the page = 1); `BlockProps` gains `pageTitle: string`.

- [ ] **Step 1:** Tests: `Section` with `{background:'dark'}` sets `data-tone="dark"`; `anchorId` becomes `id`;
  `TextBlock` at index 0 renders `<h1>`, at index 1 `<h2>`; `width:'narrow'` gives `max-w-[760px]`. Run: fail.
- [ ] **Step 2:** Implement; remove the alternating rhythm and the "h1 = hero" rule from `TextBlock`.
- [ ] **Step 3:** `npm run check`. Expected: pass. Commit `Blocks: section settings and heading levels`.

### Task 5: Tags and global content types

**Files:**
- Create: `sanity/schemaTypes/documents/tag.ts`, `caseStudy.ts`, `announcement.ts`, `report.ts`, `organisation.ts`,
  `person.ts`, `testimonial.ts`; `app/routes/caseStudy.tsx`, `app/routes/announcement.tsx`
- Modify: `sanity/siteConfig.ts` (`CASE_STUDIES_PATH = '/our-work/case-studies'`,
  `ANNOUNCEMENTS_PATH = '/insights/announcements'`), `sanity/pagePaths.ts` (`LINKABLE_TYPES`, `DOCUMENT_HREF_GROQ`,
  path helpers), `app/routes.ts` (routes before the page splat), `sanity/presentation/resolve.ts`,
  `sanity/structure/index.ts`, `sanity/schemaTypes/index.ts`, `documents/page.ts` and `post.ts` (`tags`),
  `app/lib/sanity/queries.ts` (`CASE_STUDY_QUERY`, `ANNOUNCEMENT_QUERY`, `SITEMAP_QUERY`, `SEARCH_QUERY`,
  `SEARCH_STAMP_QUERY` types), `app/lib/search/records.ts`
- Test: `tests/documentTypes.test.ts` (covers both new linkable types automatically), `tests/contentTypes.test.ts` (new)

**Interfaces:**
- Produces: `TAG_GROUPS` in `richTextOptions.ts` (portfolio, support, pillar, way-of-working, status);
  documents as in the spec table; `caseStudyPath(slug)`, `announcementPath(slug)`; `cardFragment` (title, href,
  summary, media, tags[]->{title, group}, `_type`, date, readTime) used by Tasks 7 and 8; `readTime` computed in
  GROQ from `pt::text(pageBuilder[].content)` length / 1000 chars per minute, minimum 1.

- [ ] **Step 1:** Tests: documentTypes suite passes for `caseStudy` and `announcement`; `/our-work/case-studies/x`
  loads the case study, not a page; a page at `/our-work/case-studies` still loads. Run: fail.
- [ ] **Step 2:** Implement types, routes, href GROQ, presentation, Studio structure sections, search.
- [ ] **Step 3:** `npm run typegen && npm run check`. Commit `Content types: tags, case studies, announcements, reports, organisations, people, testimonials`.

### Task 6: Layout blocks

Blocks: `hero`, `textMedia`, `ctaBanner`, `notice`, `stats`, `accordion`, `timeline`, `embed` (block), `quotes`.

**Files:** per block: `sanity/schemaTypes/blocks/<name>.ts`, `app/components/blocks/<Name>.tsx`; modify the
registries listed in Global Constraints; `sanity/schemaTypes/documents/page.ts` (`pageBuilder` warning when the last
block isn't `ctaBanner`); `app/lib/seo.ts` (description from first `hero` or `textBlock`).
- Test: `tests/blocks.test.tsx`, `tests/searchRecords.test.ts`

**Interfaces:**
- Consumes: `Section`, `Media`, `Quote`, `Stat`, `Embed`, `RichText`, `pickOption`.
- Produces: option lists in `richTextOptions.ts`: `HERO_VARIANTS`, `MEDIA_POSITIONS`, `SPLIT_RATIOS`,
  `VERTICAL_ALIGNS`, `NOTICE_TONES`, `EMBED_PROVIDERS`, `BACKGROUNDS`, `SPACINGS`.

- [ ] **Step 1:** Tests, one per block: renders from the minimal `{_type,_key}` without throwing and without an
  empty section; hero with no heading renders the page title as `<h1>`; `quotes` with 3 items renders "1 / 3" and two
  buttons and with 1 item none; `stats` renders source text; accordion uses `<details>`; timeline renders years in
  order; page validation warns `End the page with a call to action banner.` when the last block isn't `ctaBanner`;
  every block has `BLOCK_TEXT`. Run: fail.
- [ ] **Step 2:** Implement the nine blocks to the spec table's behaviour notes.
- [ ] **Step 3:** `npm run typegen && npm run check`. Commit `Blocks: hero, text and media, CTA banner, notice, stats, accordion, timeline, embed, quotes`.

### Task 7: Card grid

**Files:** `sanity/schemaTypes/blocks/cardGrid.ts` (block wraps `objects/cardGrid.ts`), `app/components/blocks/CardGridBlock.tsx`,
`app/components/CardGrid.tsx`, fragments (`cardGridFragment`: items with `link` resolved plus the linked document's
`cardFragment` fields), richText inline renderer.
- Test: `tests/blocks.test.tsx`

- [ ] **Step 1:** Tests: card linking a page with no overrides shows the page's title; override title wins; a web
  address card renders an external link with `rel="noopener"` marked external; dangling reference is skipped;
  `columns: 4` gives `lg:grid-cols-4`; works inline in rich text. Run: fail.
- [ ] **Step 2:** Implement. `npm run typegen && npm run check`. Commit `Blocks: card grid`.

### Task 8: Feed and picker blocks

Blocks: `contentFeed`, `featuredStories`, `logoWall`, `peopleGrid`.

**Files:** per block schema and component; fragments using `^` for the page's tags; `app/components/Card.tsx`
(grid card and list row).
- Test: `tests/blocks.test.tsx` (GROQ through `memorySource`)

**Interfaces:**
- Consumes: `cardFragment`, `TAG_GROUPS`.
- GROQ fetches at most 12 items; `limit` is applied in the component (GROQ slices need literals).

- [ ] **Step 1:** Tests (in-memory GROQ): automatic feed on a page tagged "Maths" lists only Maths case studies,
  newest first; with no tags lists the newest; empty result renders null; chosen items keep their order; logo wall
  never shows `anonymised`/`hidden` organisations and shows "and N more supporters who prefer not to be named" when
  anonymised ones match; people grid shows only `optIn` people of the group; featured stories with `featured` unset
  in automatic mode picks one per portfolio tag. Run: fail.
- [ ] **Step 2:** Implement. `npm run typegen && npm run check`. Commit `Blocks: content feed, featured stories, logo wall, people grid`.

### Task 9: Block library demo content

**Files:** Create `scripts/seed-blocks.mjs` (`buildBlockLibrary()` returning documents with ids prefixed
`demo-`, and a `main()` importing them with `sanity datasets import --replace` of those ids only); `package.json`
script `seed:blocks`. Modify `tests/support/seed.ts` to include them.
- Test: `tests/blockLibrary.test.ts`

- [ ] **Step 1:** Test: the library page's `pageBuilder` contains every block type in `blockTypes`; PAGE_QUERY for
  `/block-library` returns it with `seo.noIndex` true; every block renders through `PageBuilder` without throwing.
  Run: fail.
- [ ] **Step 2:** Implement with placeholder images generated as small grey PNGs (uploaded once by the import).
- [ ] **Step 3:** `npm run check`. Commit `Demo: block library page and content`.

### Task 10: Verify, migrate, ship to main

- [ ] **Step 1:** Run the worktree's dev server on 5176 / 3336; check `/block-library` at 375, 768, 1024, 1280 in
  headless Chrome; Studio opens and every block can be added.
- [ ] **Step 2:** Dry-run `wireframe-vocabulary` migration against the dataset; show the owner the change count.
- [ ] **Step 3:** With the owner's go-ahead: run the migration, `npm run seed:blocks`, merge the branch into main.

# Studio Release 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Editors can publish real content without placeholder images, and reports can be linked or found at old addresses.

**Architecture:** One media rule in the schema and one matching check on the site. Reports join the existing lookup for
would-be 404s. The clean-up script is a pure plan plus a thin command, like `redirects-import.mjs`.

**Tech Stack:** Sanity Studio 6, React Router 8, GROQ with TypeGen, Vitest.

**Spec:** [2026-12-24-studio-release-1-design.md](../specs/2026-12-24-studio-release-1-design.md)

## Global Constraints

- Comments are at most two lines, and none in production code mention tests (`tests/codeStyle.test.ts`).
- GROQ stays literal text, so TypeGen can read it. Regenerate and commit `schema.json` and `sanity.types.ts`.
- Nothing writes to the live dataset. The clean-up runs without `--apply` only.

## Review Focus

- A media with only a mobile image or a caption: refused, not silently dropped (task 1).
- A case study card whose own media is empty: falls back to its page's hero (task 1).
- An old address typed as a full URL or with a trailing slash: refused with the right form (task 2).
- A demo document an editor has turned into real content: kept (task 4).
- A demo tag used by a real entry, or by a demo document that is kept: kept (task 4).

### Task 1: Optional media

**Files:** `sanity/schemaTypes/objects/media.ts`, `sanity/schemaTypes/blocks/layoutBlocks.ts`,
`sanity/schemaTypes/richText.ts`, `app/lib/richtext.ts`, `app/lib/sanity/fragments.ts`, the components that draw media.
Test: `tests/optionalMedia.test.ts`.

**Interfaces:** `validateMedia(value: unknown, options?: {required?: boolean}): true | string` in `media.ts`;
`hasMedia(media: MediaValue | null | undefined): boolean` in `app/lib/richtext.ts`.

- [ ] Tests, through the Studio's own `validateDocument`: an untouched media passes on announcements, case studies,
  quotes, stats, timeline items and cards; fails on text and media, split and media heroes, and in rich text; passes on
  a text hero. A caption or mobile image alone, and Video with no video, fail.
- [ ] Tests on the site: quotes, stats, feed cards, cards and the item page draw an empty media as if it weren't there.
- [ ] Implement, run, commit.

### Task 2: Reports

**Files:** `sanity/schemaTypes/documents/report.ts`, `app/lib/sanity/queries.ts`, `app/lib/sanity/fragments.ts`,
`app/lib/feeds.ts`, `app/components/blocks/FeedCard.tsx`. Test: `tests/reports.test.ts`.

**Interfaces:** `externalUrl` on `report` and on `FeedItem`; `REDIRECT_QUERY` keeps its `{permanent, to}` shape.

- [ ] Tests: neither PDF nor address fails, either passes; a card links to the PDF first, then the address; an old
  address redirects (301) to the PDF or the address, an editor's redirect wins, a draft report never redirects; an old
  address in the wrong form, repeated, or already in use is refused.
- [ ] Implement, `npm run typegen`, run, commit.

### Task 3: Slugs

**Files:** `sanity/pagePaths.ts`, `sanity/schemaTypes/slug.ts`. Test: `tests/pagePaths.test.ts`.

**Interfaces:** `MAX_SLUG_LENGTH = 60`; `slugifySegment` unchanged in signature.

- [ ] Tests: a long title is cut between words at 60 or fewer; one 60 characters long is kept whole; one long word is
  cut at 60; `insights` and `our-work` are not reserved.
- [ ] Implement, run, commit.

### Task 4: Demo clean-up

**Files:** `scripts/clean-demo.mjs`, `scripts/clean-demo.d.mts`, `scripts/queryDataset.mjs` (moved out of
`redirects-import.mjs`), `package.json` (`demo:clean`). Test: `tests/cleanDemo.test.ts`.

**Interfaces:** `planCleanUp({documents, seed}): {remove: DemoDocument[]; keep: Array<{document; reason: string}>}`;
`describeCleanUp(plan, {apply}): string[]`.

- [ ] Tests: unchanged and unused documents go; changed ones, ones with a draft, and ones used by anything that stays
  are kept with the reason, following references through kept documents.
- [ ] Implement, run, then run without `--apply` on the live dataset and read the list. Commit.

### Task 5: Docs and checks

- [ ] `docs/pages.md`, `docs/testing.md`, `README.md`, `CONTEXT.md` where they describe the above.
- [ ] `npm run check`, `npm run format:check`, `npm run typegen` with no diff, `npm run build`, `npm run check:bundle`.

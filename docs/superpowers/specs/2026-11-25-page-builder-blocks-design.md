# Page builder blocks from the wireframes: design

Date: 25 November 2026. Status: agreed in conversation; awaiting the owner's approval of this document.

Source: Ecrubox wireframes v1 (Figma "Purposeful Ventures", page "Wireframing", 23 November), exported as PDFs:
"00 · Read me", "01 · Atoms", "02 · Global", "03 · Section blocks (page builder)". All 19 block notes were read.

## Why

The wireframes define the site as page templates built from **15 section blocks** (B01 to B15), each named as a
proposed Sanity block. The codebase today has one block (`textBlock`) and the styling of the starter site it was
built from. This work builds the block set, the content types the blocks select from, and a fresh, neutral styling
base, so editors can assemble the launch pages and the brand can be applied later as a token change.

The owner's rules:

- **One text editor, one media component, reused inside every block.** A block is a layout with slots, not a form
  of single-purpose text fields. `richText` is the editor; a new `media` type is the image/video component.
- **Rich text renders with Tailwind Typography (`prose`).** Type styles live in Tailwind 4 theme variables so text
  outside rich text can use the same styles.
- **The text editor offers custom components** (like the image component today): media, quote, stat, buttons,
  embed, card grid.
- **Lists come from global content types** that blocks select from (case studies, announcements, reports,
  organisations, people, testimonials).
- **Fresh start on styling.** The starter site's editorial styling is removed, not adapted.

## Goals

- All 15 blocks exist in the Studio and render on the site, each registered in the places `docs/pages.md`
  ("Adding a block") lists plus search (`BLOCK_TEXT` in `app/lib/search/records.ts`).
- Every prose slot is `richText`; every image or video slot is `media`.
- Plain fields only for data a layout depends on, and for short labels a layout positions (stat number, accordion
  title, timeline year, notice label, view-all links).
- Six global content types the blocks reference, with tags for automatic feeds.
- Neutral wireframe styling across the site: black, white and greys, one sans-serif, `prose` for all rich text.
- **A demo page** with one of every block (both card grid widths and both feed layouts where relevant) filled with
  dummy content, plus enough dummy content-type documents for the feeds and pickers to show something.

## Non-goals

- **Visual design and brand.** Build to the wireframes' structure and stacking notes only.
- **Globals** (header, footer, breadcrumb, cookie banner, filter bar, load more, mobile menu). They keep working on
  the neutral tokens and are rebuilt in separate work.
- **Detail-page templates** for case studies (standard and funder version), announcements and reports (T09, T10, T13
  and so on). Those documents get a slug and a basic page so cards can link to them; the designed templates are
  later work.
- **Cookie consent for embeds.** The embed block stores its fallback link and consent note, but renders the embed
  directly for now. Consent is worked out with the cookie banner.
- **Building the 25 template pages** in the Studio (editorial work after this).

## Anti-goals

- A block with its own heading / standfirst / body text fields alongside rich text.
- A second image or video type anywhere.
- Anything the MT feedback rules out: horizontal or pinned timelines, auto-rotating quotes, internal links opening
  new tabs, stats in plain repeated boxes.
- Leftover starter styling (lime / coral / blue accents, serif italic display text, huge uppercase headings) showing
  through on the new blocks.

## Constraints

- Sanity v6, React Router 8, Tailwind 4 with `@tailwindcss/typography` (already installed).
- Blocks must also work inside a **global block** (they share `blockMembers`), and expose `dataSanity()` on the root
  and `dataSanity('<field>')` on each slot for Presentation.
- TypeGen needs literal GROQ; `npm run typegen` after schema changes.
- Breakpoints are Tailwind defaults; frames are drawn at xl (1280) with a 1152 content width and 20px mobile gutters.
  Grids go 4 > 2 > 1 at lg and sm; split blocks stack media first below md.
- The owner's dev servers on ports 5173 and 3333 stay running. Test in a copy on other ports.

## Approaches considered

1. **Slots plus data fields (chosen by the owner).** Prose is rich text, including the section header; images are
   `media`; plain fields only for data and positioned labels.
2. **Pure slots.** Even stats and people in rich text. Layouts can't reliably find "the number"; Studio previews get
   vague. Rejected.
3. **Fixed section header fields plus a rich text body.** Two places to write text in every block, against the
   owner's rule. Rejected.

## Styling: the fresh start

- **Removed:** the `.prose-editorial` treatment and every `.rt-*` class in `app/app.css`; the `default` / `compact`
  `SCALES` in `RichText.tsx` and the `not-prose` heading, lead, small and quote renderers; the Inter Tight and
  Instrument Serif fonts; the `ink` / `paper` / `accent` / `blue` / `coral` colour tokens.
- **New tokens in `@theme`:** neutral colours (for example `--color-fg`, `--color-bg`, `--color-muted`,
  `--color-line`, `--color-surface-light`, `--color-surface-dark`), one system or neutral sans font, and a type scale
  (`--text-display`, `--text-h1` to `--text-h4`, `--text-lead`, `--text-small`, `--text-eyebrow`) with matching
  utility classes.
- **`prose` styles all rich text.** Its element styles point at the same type tokens, so a heading in rich text and a
  card title outside it match. `RichText`'s `size` maps to `prose` modifiers: `sm` (cards, accordion answers,
  timeline entries), `base` (default) and `lg` (hero, CTA banner). Dark sections use `prose-invert`.
- Existing components (header, footer, search dialog, breadcrumbs, buttons) are switched to the new tokens so nothing
  breaks; their real design comes with the globals work.

## Rich text: the editor

- **Styles:** Normal, Lead paragraph, Small print, Eyebrow (new), Heading 1 to Heading 4.
- **Lists:** bullets, numbers.
- **Marks:** bold, italic, underline, link.
- **Custom components** (inserted between paragraphs, like the image today):
  - `media` (replaces the current image and video items)
  - `quote` (the quote atom: quote, name, role, organisation)
  - `stat` (number, label, source)
  - `buttonGroup` (up to two buttons, existing)
  - `embed` (the same fields as the embed block)
  - `cardGrid` (the same object as the card grid block)
- **Removed from the vocabulary** (the fresh start): Quote style, checklist, strikethrough, code, superscript,
  subscript, highlight, serif italic, caps, text and marker colours, link styles, callout, divider. Notices are the
  `notice` block; quotes are the `quote` component.
- A migration in `migrations/` converts existing content: image and video items become `media`, pull quotes become
  `quote`, Quote-style paragraphs become normal, and removed marks are stripped. It is written to be safe to re-run.

## Shared pieces

### `media` (new object type)

- `kind`: image | looping video | embedded video (radio, default image)
- `image`: `imageWithAlt` (alt text, mobile crop). The poster for a looping video.
- `video`: an MP4 file for a looping, muted, autoplaying video with a pause control; reduced motion shows the poster.
- `url`: YouTube or Vimeo link for an embedded video (the existing `video` validation).
- `caption`
- `display`: `imageDisplay` (shape, shape on phones, cover or contain). Blocks that fix a shape (hero 4:3, person
  1:1) ignore it.

`imageWithAlt` stays as the image type inside `media`, for SEO share images and for post main images.

### `sectionSettings` (object, a `settings` field on every block)

- `background`: white | light | dark (default white; `ctaBanner` defaults to dark)
- `spacing`: default | compact | none
- `anchorId`: optional, so links can jump to the section

Collapsed by default. Replaces the alternating light / dark rhythm in today's `TextBlock`.

### Tags

- `tag` document: `title`, `slug`, `group`. `group` is a fixed list in code: portfolio, level of support, pillar,
  way of working, status (current / past), extended from IA v4 as needed.
- A `tags` field (references to `tag`) on `page`, `post` and the content types below. "This page's tags" is what an
  automatic feed filters on by default (the read me's `page.context`).

## Global content types

Minimal fields for the blocks to work; the designed detail templates come later. All have `tags`.

| Type | Fields | Has a page? |
|---|---|---|
| `caseStudy` | title, slug, summary (short text), media, partner organisation (reference), pull quote, outcome line, funder version flag, page builder | Yes: `/our-work/case-studies/[slug]`, title plus page builder until T09/T10 are built |
| `announcement` | title, slug, date, summary, media, page builder | Yes: `/insights/announcements/[slug]` |
| `report` | title, slug, date, summary, file (PDF), `legacyPaths[]` (F21) | Links to the PDF; shows file type and size |
| `organisation` | name, logo (`imageWithAlt`), website, type (funder / partner / portfolio organisation), support level, status, visibility (listed / anonymised / hidden) | No |
| `person` | name, role, photo (`imageWithAlt`), group (Management Team / incubation leads / CEOs / trustees), portfolio (tag), opt-in, short bio | No |
| `testimonial` | quote, name, role, organisation (reference or text) | No |

Each type with a page is added to search (`app/lib/search/records.ts`), the sitemap and link resolution the same way
`post` is. Studio structure gets a section for each.

## The blocks

Each block has `content` (rich text: the section header and any intro) where it has one, its own fields, and
`settings`. `richText` keeps the name `textBlock` (Studio title "Rich text") to avoid a migration.

| ID | Block | Fields beyond `content` and `settings` | Behaviour (from the wireframe notes) |
|---|---|---|---|
| B01 | `hero` | `variant` (text / split / media), `media` (required for split and media) | Top of every page. If `content` has no heading, the page title renders as the `<h1>`. Up to two buttons, in rich text. Media variant: text panel over the media; below md the panel drops under the media, cropped 4:3. Split: media under the text below md. |
| B02 | `textMedia` | `media` (required), `mediaPosition` (left / right), `ratio` (50/50 / 60/40), `verticalAlign` (top / centre) | Below md: media first, whichever side it sits on at desktop. |
| B03 | `textBlock` ("Rich text") | `width` (narrow 760 / wide 1152) | The workhorse block. Same on mobile at either width. |
| B04 | `cardGrid` | `columns` (2 / 3 / 4), `items[]`: `link` (a page, a content-type document or a web address), `title` and `text` (optional plain-text overrides), `media` (optional image or icon) | Without overrides a card shows the linked document's title and summary. Below lg 2 columns, below sm 1. Also offered inside rich text. Card overrides are plain text, so rich text can't nest inside rich text. |
| B05 | `contentFeed` | `docType` (case study / announcement / report / organisation / post), `source` (automatic / chosen), `filters` (extra tags), `sort`, `limit`, `layout` (grid / list), `viewAll` (link), chosen: `items[]` | Automatic = this page's tags plus `filters`. Hides itself when empty. Grid: image, tags, title, type, read time; 3 items on mobile then the view-all link. List: date first (announcements), file type and size (reports). |
| B06 | `featuredStories` | `featured` (case study), `more[]` (up to 3 case studies) or automatic, `viewAll` (link) | One large story with pull quote, up to 3 smaller ones with outcome line. Tag = portfolio. Ordering is open (F3): automatic picks one per portfolio; never rotates on a timer. Below lg stacks. |
| B07 | `logoWall` | `source` (automatic by type, portfolio, support level, status / chosen), `showFilters`, `limit`, `link` | Only `visibility: listed`; anonymised organisations show as a count line (F7, F20). Wraps 6 > 4 > 3 > 2; 6 on mobile then the link. |
| B08 | `quotes` | `items[]`: a testimonial reference, or written in place (quote, name, role, organisation); `media` (optional, beside a single quote) | More than one: previous / next controls with "1 / 3". No autoplay. |
| B09 | `stats` | `items[]`: `number` (string, so "120+" works), `label`, `source` (required); `media` (optional infographic or image) | Not plain repeated boxes. Below md one column, visual last. |
| B10 | `ctaBanner` | none (heading, line and up to two buttons are rich text, `lg`) | Dark by default. The Studio warns when a page's last block isn't one. Buttons stack full width on mobile. |
| B11 | `accordion` | `items[]`: `title`, `content` (rich text, `sm`) | Answers are in the HTML for search. The whole row is the tap target. |
| B12 | `timeline` | `items[]`: `year`, `title`, `content` (rich text, `sm`), `media` (optional) | Vertical, fully visible, no pinned or sideways scroll. |
| B13 | `peopleGrid` | `group`, `showFilter` (chips by group), `portfolio` (optional filter) | Only people with opt-in. 4 > 2 > 1. |
| B14 | `embed` | `provider` (Teamtailor / video / other), `url` (URL or ID), `fallbackLink`, `consentNote` | Renders the embed directly for now; consent comes later (non-goals). |
| B15 | `notice` | `label` (for example "Important"), `tone` (info / important) | Body is rich text. Holds the agreed funding-rounds line (F6). |

Search: each block's rich text through `richTextToText`, plus its data fields (stat labels, accordion titles,
timeline entries, quotes written in place) as body text. Feeds contribute only their `content`; listed documents are
indexed as themselves.

SEO description fallback (`app/lib/seo.ts`) uses the first `hero` or `textBlock` rich text.

Heading levels: the first block on the page renders its first heading as level 1 (a hero with no heading renders the
page title). Every other block's headings start at level 2, and headings inside cards and inline components sit one
level below their block's.

## The demo page

A page titled "Block library" at `/block-library`, marked noindex and kept out of navigation, holding in order: hero
(text), hero (split), hero (media), text + media (left and right), rich text (with every custom component inline),
card grid (3 and 4 columns), content feed (grid and list), featured stories, logo wall, quotes, stats, accordion,
timeline, people grid, embed, notice, CTA banner. Dummy text follows the wireframes' placeholder copy. Created by a
script (alongside `scripts/seed.mjs`) together with dummy tags and two to six documents of each content type, so
the feeds, logo wall and people grid fill themselves. Placeholder images are uploaded once and reused.

## Decided by the owner

- Approach 1 (slots plus data fields).
- `prose` for all rich text.
- One `media` type everywhere.
- Content types are global documents that blocks select from, built in this work.
- Custom components in the text editor: media, quote, stat, buttons, embed, card grid.
- Embed consent deferred.
- The old styling is removed: fresh start.
- A demo page with one of every block.

## Calls made in this design (the owner can overrule)

- Section header written in rich text, with a new Eyebrow style.
- The rich text vocabulary is trimmed to what the wireframes use (list above), with a migration for existing content.
- Card grid overrides are plain title and text, so card grids can sit inside rich text without nesting.
- Content types get only the fields the blocks need, plus a basic page for those with one.
- Tags are documents with a fixed list of groups.
- `textBlock` keeps its name.
- A hero with no heading shows the page title as the `<h1>`.

## Left to the builder

- Exact token names, the neutral palette values and how `prose` is customised in Tailwind 4.
- Accessible patterns for the accordion, quote controls and people filter chips.
- Studio previews and icons for each block and type.
- How placeholder images for the demo are generated.

## Testing

`npm run check` (typecheck and tests, in-memory GROQ harness) and `npm run typegen`. Extend
`tests/searchRecords.test.ts` (every block and searchable type has text), `tests/richTextVocabulary.test.ts` (every
vocabulary item and custom component renders), `tests/globalBlocks.test.ts` (blocks inside a global block) and
`tests/content.test.ts`. Test the migration on seed data. Check the demo page in a copy of the project on ports other
than 5173 and 3333, at 375, 768, 1024 and 1280 wide.

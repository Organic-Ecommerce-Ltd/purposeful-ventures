# Pages, URLs and the page builder

## Pages and the page builder

- The top-level page with slug `home` is served at `/`, and `/home` redirects there. `api`, `studio` and `assets`
  can't be used as a top-level slug (the app owns those paths). Pages can be nested: see
  [Nested pages](#nested-pages).
- **The blog is a page too**: the top-level page with slug `blog` (`BLOG_SLUG`, from `BLOG_PATH` in
  [sanity/siteConfig.ts](../sanity/siteConfig.ts)). Its blocks come first, then the posts, newest first, a page at a
  time ([app/routes/blog._index.tsx](../app/routes/blog._index.tsx)). So editors give it content and SEO fields like
  any page, and link to it by reference from the nav or rich text. Posts live below it (`/blog/<slug>`), so it can't
  have child pages: the parent picker never offers it. Without one (or with no blocks) the blog shows a plain
  title.
- The page builder offers the wireframes' 15 blocks (below). Every page should end with a **call to action banner**:
  the Studio warns when one doesn't. The first block on a page holds its `<h1>`: a hero with no heading of its own
  shows the page's title.
- A block can also be made once and placed on many pages: a [global block](#global-blocks).
- **Every block has a lifespan and an on/off switch**, beside it in the Studio's list of blocks
  ([shared.ts](../sanity/schemaTypes/blocks/shared.ts)). Evergreen or time-sensitive is for editors only: a
  time-sensitive block's form says when it was last edited. A block switched off stays in the Studio but not on the
  site: queries read blocks as `[enabled != false]`, so blocks from before the switch count as on.

## The blocks

From the Ecrubox wireframes v1 (Figma, 23 November 2026). Each is a layout with slots: its text is the one text editor
(`content`, so a section header's eyebrow, heading, standfirst and buttons are written there), its images are
**media**, and it has plain fields only for data its layout needs. Every block has **Section settings** (background,
spacing, anchor). The home page holds one of each (`npm run seed:blocks`).

| | Block | Fields beyond its text and section settings |
| --- | --- | --- |
| B01 | Hero (`hero`) | variant: text, split or media; media |
| B02 | Text and media (`textMedia`) | media; media left or right; 50/50 or 60/40; line up top or centre |
| B03 | Rich text (`textBlock`) | narrow (768px, `max-w-3xl`) or wide (the container) |
| B04 | Card grid (`cardGrid`) | 2, 3 or 4 columns; cards: a link, optional title, text and media (else the linked page's) |
| B05 | Content feed (`contentFeed`) | what to show (case studies, announcements, reports, organisations, posts); grid or list; automatic (by tags) or chosen; sort; limit; view all link |
| B06 | Featured stories (`featuredStories`) | automatic (one per portfolio) or a chosen featured case study and up to three more; view all link |
| B07 | Logo wall (`logoWall`) | automatic (by type and tags) or chosen organisations; filters; limit; link. Only listed organisations are named |
| B08 | Quotes (`quotes`) | testimonials, or quotes written in place; media beside a single quote. Never auto-rotates |
| B09 | Stats (`stats`) | stats (number, label, source); optional infographic |
| B10 | Call to action banner (`ctaBanner`) | none: dark by default |
| B11 | Accordion (`accordion`) | items: a title and rich text |
| B12 | Timeline (`timeline`) | milestones: year, title, rich text, optional media. Vertical only |
| B13 | People grid (`peopleGrid`) | teams; team filter; portfolio. Only people who have opted in |
| B14 | Embed (`embed`) | Teamtailor, video or other; address; fallback link; consent note (consent not built yet) |
| B15 | Notice (`notice`) | label; info or important |

The blocks that list things pick from **content types**: case studies and announcements (each with a page of its own,
under `/our-work/case-studies` and `/insights/announcements`), reports, organisations, people and testimonials, all
tagged from one list of **tags**. A **report** has no page of its own: it is a PDF, or the web address of a report on
another site (the PDF wins if it has both). The design is in
[docs/superpowers/specs/2026-11-25-page-builder-blocks-design.md](superpowers/specs/2026-11-25-page-builder-blocks-design.md).

## Nested pages

Pages nest through a **Parent page** field, and a page's **slug is just its own last segment**. The URL is built from
the chain of parents:

| Page | Parent | Slug | URL |
| --- | --- | --- | --- |
| Portfolio | none | `portfolio` | `/portfolio` |
| Case Studies | Portfolio | `case-studies` | `/portfolio/case-studies` |
| Fictional Academy | Case Studies | `fictional-academy` | `/portfolio/case-studies/fictional-academy` |

**In the Studio**

- **Pages → Page tree** shows the **whole hierarchy at once**: every page, each parent followed by its children,
  indented (`↳`), with a folder icon on pages that have children. It updates live as pages are created, moved or
  renamed, and a ⚠ marks a page whose parent is missing. Click a page to edit it; **New page** is in the pane's menu.
- **Pages → All pages (A to Z)** is the flat list; each entry shows its full URL.
- **Parent page** is a normal reference picker, but it only offers valid parents: not the page itself, not any of its
  own descendants, and nothing so deep that the page (and its children) wouldn't fit. Validation backs this up.
- **Generate** makes a slug of at most 60 characters from the title, cut between words; a longer one can be typed.
- Under the slug field the Studio shows the **full URL** as you type, and slugs only need to be unique among siblings
  (`/portfolio/overview` and `/the-tech/overview` can coexist).

**How it works**

- The URL is **computed, never stored**. Move a page or rename a parent's slug and the whole branch follows: nothing
  to cascade, nothing to go stale. The site, nav and footer links, Presentation and the Studio all use the same module
  ([sanity/pagePaths.ts](../sanity/pagePaths.ts)).
- A request for `/one/two/three` finds the page with slug `three` whose parent is `two` whose parent is `one`, so
  `/two/three` or `/three` never match by accident (they 404, or follow a [redirect](#redirects)).
- Nav and footer link to pages **by reference**, so they keep working when a page moves.
- **Breadcrumbs.** A nested page shows where it sits (Home › Portfolio › Case Studies › Fictional Academy) above
  its content, and tells search engines the same in structured data: both come from one trail, `pageTrail` in
  [app/lib/breadcrumbs.ts](../app/lib/breadcrumbs.ts), built from the ancestors `PAGE_QUERY` fetches. Top-level
  pages have none, since their trail would only say "Home". The component is
  [app/components/Breadcrumbs.tsx](../app/components/Breadcrumbs.tsx).
- **Depth is capped at 5 levels** so the chain resolves with a fixed GROQ expression (GROQ has no loops). To allow
  more, **add one line to the top of `PAGE_PARTS_GROQ` in [sanity/pagePaths.ts](../sanity/pagePaths.ts)**, run
  `npm run typegen`, and that is all: the limit is counted from that expression, and the parent picker, the Studio's
  checks, the previews, the route matching and the breadcrumbs all follow it. (It is a hand-written literal, not
  generated, because TypeGen can't run code.) The tests check it.
- A page whose parent has been deleted is treated as a top-level page, which is how the page tree shows it (with a
  ⚠). Fix it by choosing a new **Parent page**.
- A link typed by hand (`/portfolio`) won't follow a moved page: choose **Page or post** in the link instead, which
  does.
- **Links.** One rule decides what counts as a link, for the Studio's validation and for what the site renders
  ([sanity/linkRule.ts](../sanity/linkRule.ts)): a full `https://` URL, `mailto:`, `tel:`, a path starting with `/`,
  or `#anchor`. A bare `contact` isn't a link, and the Studio says so rather than letting it through to be dropped on
  the site.

## Redirects

Moving or renaming a live page or post changes its address, and the old one would 404. A **redirect** sends visitors
and search engines from the old address to the right place. They are documents under **Redirects** in the Studio
([sanity/schemaTypes/documents/redirect.ts](../sanity/schemaTypes/documents/redirect.ts)): an old address on this
site (**From**), where it goes now (**To**: any [link](components.md#links-and-buttons), a page or post by reference
so it follows the page if it moves again), and whether the move is **Permanent** (301, the default) or temporary
(302). There are four ways to get one.

**1. Made for you when a page or post moves.** When an editor publishes a change that alters an address (a new slug,
or a new **Parent page**), Publish stops to say what will move, and offers to redirect the old addresses
([sanity/actions/](../sanity/actions/redirectsOnPublish.ts)):

> This page moves from /a/b to /a/bee, and 3 pages below it move with it.
> `/a/b → /a/bee`, `/a/b/c → /a/bee/c`, … 4 redirects will be made from the old addresses.

- **The pages below move too**, since their addresses start with their parent's: each gets its own redirect.
- **Each redirect points at the page, not at its new address.** If the page moves again, the old redirects follow it
  to the newest address: there are never chains.
- **It asks only when an address changes.** An ordinary edit publishes as it always did, and costs no extra query.
  The redirects are made just before the publish, and marked **Made when a page or post was renamed or moved**, so
  you can tell them apart and delete any you don't want.
- **It never overwrites a redirect an editor made.** If an old address already redirects somewhere else, that is
  left as it is, and the dialog says so.
- **Not covered:** the homepage's own address (`/` is always served), the blog's (`/blog`), pages deleted or
  unpublished (there is nowhere to send visitors), and anything published outside the Studio (an import, the API, a
  release). Add those by hand or with the import below.

**2. From the page itself, for short or vanity addresses** (`/give` for a flyer): the **Addresses** tab beside a page's
or post's form ([sanity/components/AddressesView.tsx](../sanity/components/AddressesView.tsx), logic in
[sanity/shortAddresses.ts](../sanity/shortAddresses.ts)). It lists every redirect that leads to the document (short
addresses and the old ones from moves), with an **Edit** link and **Remove** for each, and a box to add one.

- **An added address works at once**: it is created as a published redirect to the document, nothing to publish.
- **It's temporary (302) unless you tick Permanent**, since a short address may be pointed elsewhere later and
  browsers remember a 301 for a long time.
- **It refuses an address already in use**: by another redirect (live or draft), or by a page or post, which would
  always win. The same rules as any redirect apply otherwise (no homepage, `/blog`, `/studio`, `?` or `#`).
- **Addresses are case-sensitive**: `/Give` and `/give` are different, so keep them lower case.
- They are ordinary redirects, so they also appear under **Redirects**, and the site serves them the same way.

**3. By hand**, for anything else: **Redirects → New**.

**4. In bulk, from a spreadsheet**: `npm run redirects:import -- redirects.csv` ([scripts/redirects-import.mjs](../scripts/redirects-import.mjs)),
for a migration from an old site, say. A CSV (or a tab or semicolon file, as spreadsheets export them), one redirect per
row; the header row is optional, and the columns can come in any order if named:

```csv
from,to,permanent
/old-about,/about,yes
/old/news.html,/blog,
/old-team,/about#our-people,
/summer-fair,https://example.org/fair,no
https://old.example.com/services/web/,/the-tech,
```

- **`from`** is the old address on this site; a full address is fine (only its path counts). **`to`** is a path on this
  site or any web address. A page or post found at that path is linked **by reference** (so the redirect follows it
  if it moves), with its `#section` if it has one. **`permanent`** is `yes` (the default) or `no`.
- **It changes nothing until you add `--apply`.** The first run is a report: how many it would make, which rows can't be
  imported and why, and what is worth a look (a redirect into another redirect, a destination that isn't a page yet).
  It reads your dataset with your CLI login, like `npm run seed`, so it can tell what already exists.
- **Rows are checked by the same rules as the Studio**: a path starting with `/`, no query string, no trailing slash,
  not the homepage, `/blog` or the app's own paths, one redirect per address, and no redirect to itself, an email or a
  phone number. With any invalid row `--apply` imports nothing; `--skip-invalid` imports the others.
- **Safe to run again.** A redirect that already exists exactly like the row is skipped. One that exists differently is
  left alone unless you add `--update`, which points it at the row's destination. Imported redirects are marked
  **Imported from a file**.
- `--site https://www.example.com` reads that address, in either column, as a path on this site.

**5. On a report**: its **Old addresses** send visitors to the report, for good (301). They must be free: not a page's,
another report's or a redirect's. A redirect made later from the same address wins.

**How the site uses them**

- The site looks a redirect up **only when a request would otherwise be a 404** (`notFound()` in
  [app/lib/redirects.server.ts](../app/lib/redirects.server.ts), called by the page and post routes), so redirects
  cost nothing on normal page views. A page at the same address wins; the Studio warns when that is the case.
- Only **published** redirects apply, so a draft never sends visitors anywhere. A redirect to itself, or to something
  that isn't a link, is ignored.
- Addresses are matched **exactly** (a trailing slash and URL encoding don't matter). There are no patterns such as
  `/old/*` and no query strings (`/page.php?id=3`): those are what Netlify's own redirect rules in `netlify.toml` are
  for.
- **Deleting a page** that redirects point to leaves them with nowhere to go (a 404): delete those redirects too.

## Global blocks

A **global block** is one block (Text, or any block the page builder offers) made once under **Global blocks** in the
Studio and placed on any number of pages. A page holds only a reference to it, so it is edited in one place: change
it, and every page that uses it shows the change.

**In the Studio**

- **Global blocks** lists them. Each has a **Name**, which is how editors choose it (it is never shown on the site, or
  sent to it), and its **Block**: exactly one.
- On a page, add **Global block** in the page builder and choose one. The page can't change it: its list of blocks
  shows the global block's name, marked **Global block · Text**, and clicking it opens the global block itself. New
  global blocks are made under Global blocks, not from a page.
- Opening a global block shows where it is used (**Used on 3 pages: changes here show on all of them**), each page a
  link that opens it in Presentation. A page counts when it uses the global block in a draft, and so does a live page
  whose draft has taken it off, since visitors see it there until that draft is published.
- In **Presentation**, clicking a global block's text opens the global block. The block still drags to a new place on
  the page like any other.
- Sanity won't delete a global block that pages use: it lists them, so you can remove it from those pages first. A
  new global block shows in draft mode straight away, and to visitors once it is published. **Publish it before the
  page that uses it**: the Studio won't publish a page that refers to an unpublished document ("Referenced document
  must be published").

**How it works**

- The page builder stores a reference: `_type: "reference"`, the only reference it offers
  ([sanity/schemaTypes/pageBuilder.ts](../sanity/schemaTypes/pageBuilder.ts)). It is left unnamed on purpose: a named
  reference is stored under its name, but TypeGen still types it as `"reference"`.
- The page query follows the reference and reads the global block's own block with the same projection as a block on
  the page (`blockFragment` in [fragments.ts](../app/lib/sanity/fragments.ts)), so a block's component renders it
  unchanged. `globalBlock` is null when there is nothing to show (none chosen yet, or one that isn't published or no
  longer exists), and `chosen` says which, for the editors' notice. The global block's name isn't fetched: visitors
  never see it.
- [PageBuilder](../app/components/PageBuilder.tsx) renders it in its place, with its own section settings. Its root
  carries the page's path (so it drags) and its fields carry the global block's (so a click opens the global block).
  Where there is nothing to show, visitors see nothing and editors see a notice saying why.
- A global block holds one block, and can't hold another global block. Both lists of blocks come from
  [sanity/schemaTypes/blocks/index.ts](../sanity/schemaTypes/blocks/index.ts), so a new block is offered in both.
- Where it is used comes from `locations` in [sanity/presentation/resolve.ts](../sanity/presentation/resolve.ts): live
  queries for the pages that reference it, as Presentation shows them and as published, which ask again (a little later
  each time) if the connection drops.
- The sitemap lists the images in a page's global blocks with the page.

## Adding a block

A block touches the same places every time. TypeScript catches a missing component or search entry; this list catches
the rest. The example is a **Feature list** block: a section header, then items with a title and a line of text.

### 1. The schema

A file in `sanity/schemaTypes/blocks/` (or a definition in `layoutBlocks.ts` or `feedBlocks.ts`). Build it from the
shared pieces, so the frontend's helpers fit: `contentField()` and `settingsField` from
[shared.ts](../sanity/schemaTypes/blocks/shared.ts) (the block's text and its section settings), `media` for any image
or video, `link` or `linkWithLabel` for anywhere a link goes, `reference` for content types, and option lists from
[sanity/richTextOptions.ts](../sanity/richTextOptions.ts) for any choice.

```ts
export const featureList = defineType({
  name: 'featureList',
  title: 'Feature list',
  type: 'object',
  icon: UlistIcon,
  fields: [
    contentField('Optional eyebrow, heading and standfirst.'),
    defineField({
      name: 'items',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'featureItem',
          fields: [defineField({name: 'title', type: 'string'}), defineField({name: 'text', type: 'text', rows: 2})],
        }),
      ],
    }),
    settingsField,
  ],
  preview: {
    select: {content: 'content'},
    prepare: ({content}) => ({title: firstText(content) || 'Feature list', subtitle: 'Feature list'}),
  },
})
```

### 2. List it

Add it to `blockTypes` in [sanity/schemaTypes/blocks/index.ts](../sanity/schemaTypes/blocks/index.ts). That registers
it with the Studio and offers it everywhere blocks go: a page's page builder, and a [global block](#global-blocks).

### 3. Its query: a fragment

In [app/lib/sanity/fragments.ts](../app/lib/sanity/fragments.ts), one projection per block, listed in
`blockFragment`, which reads a block on a page and inside a global block alike. **Projections in that list are
separated by commas**: a missing one is a GROQ syntax error. Every block's `content` is already projected once, in
`blockFragment`: don't repeat it in the block's own (rich text is the largest fragment, and copied into every block the
page query outgrew Sanity's 300 KB limit).

```ts
export const featureListFragment = /* groq */ `
  _type == "featureList" => {
    items[]{ _key, title, text },
    ${sectionSettingsFragment}
  }
`
```

Which fragment for which kind of field:

| Field | Project it as | The component gets |
| --- | --- | --- |
| `richText` | `content[] ${richTextFragment}` | the text, with its links, media, buttons and cards resolved, for `<RichText>` |
| `media` | `media{ ${mediaFragment} }` | everything `<Media>` needs |
| `sectionSettings` | `${sectionSettingsFragment}` | `block.settings`, for `<Section>` |
| `link` | `link{ ${linkFragment} }` | a link for `<SmartLink link={block.link}>`, whatever it points to |
| `linkWithLabel` | `viewAll{ ${linkWithLabelFragment} }` | `viewAll.label`, and `viewAll.link` for `<SmartLink>` |
| a reference to a content type | `items[]->{ ${feedItemFragment} }` | its title, address, summary, media, tags and so on |
| anything else | its name: `title` | the value as stored |

- **Fetch only what the block renders**, field by field, never `...` (rich text is the exception: Portable Text needs
  the whole array).
- **Never store or build a URL for a page or document.** Reference it and resolve it with `DOCUMENT_HREF_GROQ`
  ([sanity/pagePaths.ts](../sanity/pagePaths.ts)), so the link follows it when it moves.
- **Write GROQ as literal text** (template literals of these constants are fine). TypeGen reads the queries without
  running any code, so a fragment built with `.map()` or `+` has no type. GROQ can't take a slice's length from a
  field: fetch a fixed number and apply a limit in the component (see [app/lib/feeds.ts](../app/lib/feeds.ts)).

### 4. Its types: generated, never written

While `npm run dev` runs, saving the schema or the fragment regenerates `schema.json` and `sanity.types.ts`
([sanity.cli.ts](../sanity.cli.ts)); otherwise run `npm run typegen`. `BlockProps<'featureList'>`
([app/components/blocks/types.ts](../app/components/blocks/types.ts)) then types the component's `block` from your
projection. Commit the regenerated files: CI fails if they are out of date.

### 5. The component

A file in `app/components/blocks/`, then one line in
[app/components/blocks/index.ts](../app/components/blocks/index.ts): `featureList: FeatureList`. Until that line
exists, `npm run typecheck` fails, naming the missing block.

```tsx
export function FeatureList({block, index, dataSanity}: BlockProps<'featureList'>) {
  const level = headingLevelAt(index)
  const Heading = `h${Math.min(6, level + 1)}` as 'h3'
  if (!block.items?.length) return null
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={level} dataSanity={dataSanity('content')} />
        <ul data-sanity={dataSanity('items')} className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {block.items.map((item) => (
            <li key={item._key} className="border-t border-line pt-5">
              <Heading className="type-h4">{item.title}</Heading>
              {item.text ? <p className="mt-2 text-muted">{item.text}</p> : null}
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  )
}
```

What every block does:

- **`<Section>` around it**, with `data-sanity={dataSanity()}`: background, spacing and anchor from its settings, and
  `data-tone="dark"` on a dark one. `dataSanity()` on the root lets editors drag, reorder and insert blocks in
  Presentation; **`dataSanity('field')` on the element that renders each field** gives click-to-edit (see
  [Visual editing in the page builder](draft-mode.md#visual-editing-in-the-page-builder)).
- **Text through `<RichText>` (or `<BlockHeader>`), images and video through `<Media>`, links through `<SmartLink>`,
  buttons through `<Buttons>`.** See [the components](components.md).
- **Native Tailwind only**: tokens and type styles for colour and type, no hand-written classes or arbitrary values
  (see [Theming](theming.md)). Anything that should change on a dark section uses the `in-data-[tone=dark]:` variant.
- **`stegaClean()` any string used in logic, a class name or an attribute**, and `pickOption()` for any option value.
  Visible text keeps its stega, which is what makes it clickable in Presentation.
- **Heading levels from `headingLevelAt(index)`**: the first block on a page holds its `<h1>`; headings inside items
  sit one level below the block's.
- **Nothing to show, nothing rendered**: a block with no items returns `null`, never an empty padded section.

### 6. The rest

- **Search.** Give the block an entry in `BLOCK_TEXT` in [app/lib/search/records.ts](../app/lib/search/records.ts), and
  its fields in `searchBlockFragment` ([app/lib/sanity/queries.ts](../app/lib/sanity/queries.ts)), so site search finds
  its words. TypeScript asks for the entry once the types are regenerated (see [Search](search.md)).
- **Images in the sitemap.** Media in a block's `media` field and in its rich text are already included. Add other
  image fields to `SITEMAP_QUERY`.
- **The home page's example.** Add one to `PAGE` in [scripts/seed-blocks.mjs](../scripts/seed-blocks.mjs); the block
  library test checks every block is there.
- **Check it.** `npm run check`, then try it in Presentation: click each field, drag the block. Run
  `npm run schema:deploy` when you deploy, so Sanity's hosted copy of the schema has it too.

## Adding a document type with its own URL

A new type of document with its own page (an event, a person, a case study kept apart from pages) needs a URL
everywhere a URL is used. In order:

1. **Schema.** A document type in `sanity/schemaTypes/documents/`, listed in `sanity/schemaTypes/index.ts`, with a slug
   field like `postSlugField` in [sanity/schemaTypes/slug.ts](../sanity/schemaTypes/slug.ts).
2. **Its path.** In [sanity/pagePaths.ts](../sanity/pagePaths.ts): a JavaScript helper like `postPath`, and a branch in
   `DOCUMENT_HREF_GROQ` (the same rule in GROQ). Add its first URL segment to `RESERVED_ROOT_SLUGS` so no page can take
   it.
3. **Its route.** A query in [app/lib/sanity/queries.ts](../app/lib/sanity/queries.ts), a route module in
   `app/routes/`, and the route in [app/routes.ts](../app/routes.ts), before the page splat. When the document isn't
   found, `return notFound(url.pathname)` so redirects apply.
4. **Links to it.** Add the type to `LINKABLE_TYPES` in [sanity/pagePaths.ts](../sanity/pagePaths.ts): every link's
   **Page or post** picker offers it from then on (menus, buttons, redirects and rich text alike).
5. **The sitemap.** Add the type to the filter in `SITEMAP_QUERY`.
6. **Presentation.** A `mainDocuments` route and a `locations` entry in
   [sanity/presentation/resolve.ts](../sanity/presentation/resolve.ts), so clicking through in Presentation finds it.
7. **The Studio.** A list item in [sanity/structure/index.ts](../sanity/structure/index.ts).
8. **Search.** Make it searchable: see [Making a content type searchable](search.md#making-a-content-type-searchable).

`npm test` checks steps 2, 4, 5 and 6 for every document type with a slug
([tests/documentTypes.test.ts](../tests/documentTypes.test.ts)).

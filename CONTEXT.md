# Purposeful Ventures site

A website that editors manage in Sanity Studio and see live, as visitors will, while they edit. The words below are the ones editors, developers and the code use, so each means one thing.

## Content

**Page**:
A document with a title, a slug, an optional parent page and content made of blocks. Every address on the site that isn't the blog or the Studio belongs to a page.
_Avoid_: Route, screen, document (too general)

**Parent page**:
The page another page sits under. It decides the page path, and it can itself have a parent.
_Avoid_: Folder, section, category

**Slug**:
A page's own last segment of its path: `case-studies`, never `portfolio/case-studies`.
_Avoid_: URL, path (a slug is only the last part of one)

**Page path**:
The address a page is served at: its parents' slugs and its own, joined with `/`. It is worked out when needed and never stored, so moving a page moves everything under it.
_Avoid_: Permalink, URL (the URL includes the domain)

**Home page**:
The top-level page whose slug is `home`. It is served at `/`, and `/home` redirects there.
_Avoid_: Index, landing page

**Orphan**:
A page whose parent no longer exists. It is treated as a top-level page and flagged in the page tree so it can be fixed.

**Post**:
A blog article, served under the blog.
_Avoid_: Article, entry

**Block**:
One item in a page's content: a hero, a card grid, a content feed and so on (the wireframes' B01 to B15). Blocks are what editors add, reorder and edit. A block is a layout with slots: its text is rich text, its images are media, and it has plain fields only for data its layout needs (a stat's number, an accordion item's title).
_Avoid_: Section, module (a section is what a block renders as on the page)

**Section settings**:
How a block sits on the page: its background (white, light or dark), the space above and below it, and an anchor links can jump to. Every block has them.
_Avoid_: Block options, styles

**Lifespan**:
Whether a block's content is **evergreen** (true until someone changes it) or **time-sensitive** (an event, a deadline, a campaign: check it when that moment passes). Every block has one, shown as a coloured label in the Studio's list of blocks. The site doesn't read it.
_Avoid_: Tag (a tag is from the shared list, on a document), status

**Switched off** (a block):
A block kept on its page in the Studio but left off the site, using the switch beside it in the list of blocks. Nothing about it is lost: switch it back on and it returns where it was. A global block's own block can be switched off too, which takes it off every page using it.
_Avoid_: Hidden (that's a page hidden from search engines), disabled, draft

**Media**:
The one image and video component: a responsive image or a responsive video. Every image slot in every block, and media between paragraphs, is media. Media nobody has added a file to is empty: the site shows nothing for it, and it stops publishing only where a block needs it.
_Avoid_: Image block, video block, asset (an asset is the uploaded file itself)

**Responsive image**:
Every image on the site: a desktop image with its alt text, an optional mobile image, a caption, and two switches, Fit image and Lazy load.
_Avoid_: Image with alt (the type it replaced)

**Responsive video**:
A video that plays like a moving image (muted, looping, with a pause control): a Vimeo file link or an MP4 upload for desktop, the same for phones if wanted, and an overlay image shown until it plays.
_Avoid_: Looping video, embedded video (YouTube and Vimeo players belong to the embed)

**Content type**:
A kind of document blocks pick from or list: case study, announcement, report, organisation, person, testimonial. Case studies and announcements also have pages of their own.
_Avoid_: Collection, post type

**Tag**:
A label from a shared list (a portfolio, a level of support, a pillar, a way of working, a status) on a page or a content document. An automatic content feed or logo wall shows what shares its page's tags.
_Avoid_: Category, keyword

**Content feed**:
A block listing case studies, announcements, reports, organisations or posts, as a grid or a list: automatically (by tags) or as chosen by an editor. It hides itself when there is nothing to show.
_Avoid_: Listing, archive

**Listed** (an organisation):
An organisation whose name and logo may be shown. Anonymised ones are counted but never named; hidden ones are neither.
_Avoid_: Public, visible

**Global block**:
A block made once, under Global blocks in the Studio, and placed on any number of pages. A page holds only a reference to it, so it is edited in one place and every page that uses it shows the same thing.
_Avoid_: Reusable block, shared block, partial, snippet

**Site settings**:
The single document holding the site title, header and footer.
_Avoid_: Global settings, config

## Rich text

**Rich text**:
Formatted text that editors write, made only from the vocabulary.
_Avoid_: Body, WYSIWYG, Portable Text (that's the storage format, not the concept)

**Vocabulary**:
Every choice an editor has in rich text: styles, lists, marks, links and the components that can sit between paragraphs (media, quote, stat, buttons, embed, card grid). The Studio offers it and the renderer draws it, from one list.
_Avoid_: Options, palette, toolbar

**Style**:
How a paragraph looks (lead paragraph, small print, eyebrow, heading 1 to 4). A heading style says how a heading looks, not which heading level it is: that depends on where the text sits in the page.

**Eyebrow**:
The small line above a section heading, written as a style in the block's rich text.

**Mark**:
A formatting applied to a run of words: bold, italic or underline. A mark that carries data of its own (a link) is an **annotation**.

**Link**:
Where something goes, and nothing about how it looks: a page or post (following it if it moves, optionally to a section of it), a web address or a path on this site, an email address, a phone number, or a file to download. What shows the link (a sentence, a button, a menu) decides how it looks. An address the site won't render (`javascript:`, a bare `contact`) is not a link.
_Avoid_: Hyperlink, URL field, internal link (it is a link to a page or post)

**Redirect**:
An old address on this site that sends visitors and search engines to where the content is now, as a permanent (301) or temporary (302) move. Looked up only when an address would otherwise be a 404. Made by an editor, when a page or post moves (the Studio offers it as the change is published), or imported from a spreadsheet. A report's old addresses do the same without a redirect of their own.
_Avoid_: Rewrite (that serves one address's content at another without moving the visitor), forward

**Button**:
A link with a label, shown as a button in one of the button styles. Buttons sit side by side, in a group of one or more.
_Avoid_: CTA (that is what a button is for, not what it is)

## Editing

**Studio**:
The editing app, served at `/studio` on the site's own domain.
_Avoid_: CMS, admin, backend

**Presentation**:
The Studio tool that shows the live site beside the editor, so editors click what they want to change.
_Avoid_: Preview, visual editor

**Draft mode**:
An editor looking at the site with unpublished content and click-to-edit switched on. It begins when Presentation opens the site and ends when the editor leaves. Visitors are never in it.
_Avoid_: Preview mode

**Live preview**:
In draft mode, the page following an editor's changes as they type, without saving or reloading. Only editors' browsers download the code behind it.
_Avoid_: Hot reload, live mode (that's the library's name for it)

**Visitor**:
Anyone looking at the published site, including search engines.
_Avoid_: User, reader

**Stega**:
Invisible characters added to text in draft mode so it can be clicked to edit. It must never reach a visitor, or a page's address, title or attributes.
_Avoid_: Encoding, markers, steganography

**Hidden page**:
A page or post an editor has asked search engines not to list. It is also left out of the sitemap and of search. Anyone with its address can still open it.
_Avoid_: Private page, unlisted page, noindex (that is the tag it produces)

## Loading content

**Content**:
What a page reads from its source: the published version for a visitor, the draft version in draft mode. Loaded in a loader and read in a component.
_Avoid_: Data, query result

**Content source**:
Where content comes from. The site uses Sanity; tests use a dataset held in memory.
_Avoid_: Backend, client, API

## Search

**Search**:
Finding published pages and posts by their words, from the header's search box or the results page at `/search`. Everything published can be found, including the words in every block and global block; drafts, hidden pages and the header and footer can't.
_Avoid_: Find, lookup, filter (a filter narrows a search, by content type for now)

**Search index**:
Every published page and post as plain text, held in the server's memory and rebuilt once it is a minute old, so a search never has to go through Sanity. Each page or post in it is a **search record**.
_Avoid_: Cache, search database

## Layout

**Container**:
The column all page content lines up with: centred, up to a fixed width, with a gutter either side.
_Avoid_: Wrapper, grid

**Image layout**:
How wide an image is shown on the page (the container, a text column, half the container), from which the browser is told which file to download.
_Avoid_: Sizes (that is the HTML attribute it produces)

**Mobile image**:
An editor's alternative of an image for phones, with its own crop and focal point: the same picture framed for a tall screen, or another shot of the same subject. Optional; the alt text describes both.
_Avoid_: Mobile version (the old name)

**Fit image**:
An editor's choice of whether an image fills the shape its block gives it (on: cover, cropped around the focal point) or sits whole inside it (off: contain). Editors never choose the shape itself: blocks fix it.
_Avoid_: Image display, shape (the old setting, gone)

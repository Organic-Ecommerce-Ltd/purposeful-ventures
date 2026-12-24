# Studio improvements, release 1: unblock editors

2026-12-24. Status: approved 2026-12-24.

## Why

The Studio test on 24 December found editors stopped by fields they had no reason to fill in. This release is the part
of the improvements plan (workstreams A, F and G) that lets real content go in, with no change to existing content.

## Goals

- **Optional media is optional.** A new media field starts with Kind set to Image and its switches on, and was then
  refused for having no image. A media field nobody has filled in now counts as empty, in the Studio and on the site.
- **Media is required where a block is nothing without it:** Text and media, the split and media heroes, and media
  placed between paragraphs. The first two could be published empty until now, because a field's own rule replaces
  its type's.
- **A report can live elsewhere.** It has a PDF, or the web address of the report on another site. The PDF wins when
  both are filled in.
- **A report's old addresses work.** They were stored but never read. Each now redirects (301) to the report.
- **Slugs made from a title are at most 60 characters,** cut between words.
- **A clean-up script for the `demo-` documents** that shows what it would delete, and deletes only when told to.

## Non-goals

- Relationships, linked quotes, the organisation model and tags (releases 2 to 4).
- A page for reports, and so a slug for them: that comes with the report template (T13).
- Running the clean-up on the live dataset, or any other change to live content.

## Decisions

- **Hero images on announcements and case studies stay optional.** They never were required; only the empty media
  field made it look that way. Alt text already falls back to the Media library's.
- **`insights` is not reserved.** `/insights/announcements` is an ordinary page under a page called `insights`, so
  reserving the name would make the listing impossible. `studio`, `search` and `assets` were reserved already, and
  draft mode lives under `api`, which is too.
- **Nothing strips "test" from slugs.** A rule for it would outlive the test entries, and would spoil a real title
  that starts with the word.
- **A redirect an editor made wins** over a report's old address, and the Studio refuses an old address that something
  else already uses.
- **The clean-up keeps a demo document when** it has changed since it was seeded, when something that isn't being
  deleted refers to it, or when it holds a draft. Six demo tags (the four portfolios, Fund and Incubate) are in use by
  real entries: they stay as they are, since editors and visitors never see an id. What is deleted is first saved to
  `.seed/`.

## Approaches

For media, the plan suggested no default Kind, validating only once one is chosen. That adds a click to every image
and leaves no way back, because a radio choice can't be cleared. Keeping Image as the default and treating an untouched
field as empty needs no change to existing content. Chosen: the second.

For old addresses, the alternative was to create redirect documents when a report is published. They would then need
keeping in step with the report. Chosen: look the report up when an address would otherwise be a 404, as redirects are.

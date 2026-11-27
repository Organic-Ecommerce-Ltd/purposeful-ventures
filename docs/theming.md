# Theming

The site is a neutral starter: black, white and greys on Tailwind's defaults, built from the Ecrubox wireframes v1
(Figma, 23 November 2026). Theming it means changing a short list of values in one place. The blocks, header and
footer don't change.

## The rule: native Tailwind first

- Use Tailwind's own utilities, spacing, breakpoints (sm 640, md 768, lg 1024, xl 1280), named sizes (`max-w-7xl`,
  `max-w-3xl`), neutral palette, type scale and font stack, as they come.
- Rich text is Tailwind Typography as it comes: `prose prose-neutral`, and `prose-invert` inside a dark section.
- The only additions are **names** for shared choices, in [app/app.css](../app/app.css): the **colour tokens** and the
  **type styles**. Each is set to a Tailwind default today (`--color-surface` is `neutral-100`, `type-h2` is
  `text-3xl md:text-4xl font-bold tracking-tight`), so the site looks like plain Tailwind, and the brand later is a
  change to those values alone.
- No hand-written component classes, and arbitrary values (`w-[37px]`) only where no named size does the job: the
  search dialog's and the mobile menu's height limits, which keep them clear of the 4.5rem header. A test fails if
  `app.css` gains a component class. Bracket variants (`in-data-[tone=dark]:`, `aria-[current=page]:`) are fine.

## What to change, and where

| To change | Edit |
| --- | --- |
| Colours | The `--color-*` tokens in `@theme` ([app/app.css](../app/app.css)): `foreground`, `background`, `muted`, `line`, `surface`, `surface-strong`. Every block, the header and the footer use them through utilities (`bg-surface`, `text-muted`, `border-line`). |
| Typeface | Add `--font-sans` (and `--font-serif` if the brand has one) to `@theme`, load the font (for example with `@fontsource`), and preload its main file in `links()` in [app/root.tsx](../app/root.tsx). Without `--font-sans`, Tailwind's system font stack is used. |
| Type sizes and weights | The `@utility type-*` blocks in [app/app.css](../app/app.css) (display, h1 to h4, lead, small, eyebrow), each made of Tailwind's own size, weight and tracking classes. Rich text and every other heading use them, so one change moves both. |
| Rich text colours | To move away from `prose-neutral`, set Typography's `--tw-prose-*` variables to the tokens in `app.css`, or pick another of its colour themes in [app/components/RichText.tsx](../app/components/RichText.tsx). |
| Buttons | `BUTTON_CLASSES` in [app/components/Buttons.tsx](../app/components/Buttons.tsx): utility classes per style, with their dark-section versions. Adding a style starts in `BUTTON_STYLES` ([sanity/richTextOptions.ts](../sanity/richTextOptions.ts)). |
| Section backgrounds and spacing | `BACKGROUND_CLASSES` and `SPACING_CLASSES` in [app/components/blocks/Section.tsx](../app/components/blocks/Section.tsx). |
| Page width and text column | [app/lib/layout.ts](../app/lib/layout.ts): `max-w-7xl` (1280px, so 1200px of content inside the gutters) and `max-w-3xl` (768px) for narrow text. Image sizes follow from these classes. |
| Header and footer | [SiteHeader.tsx](../app/components/SiteHeader.tsx) and [SiteFooter.tsx](../app/components/SiteFooter.tsx). They are plain on purpose until they are designed. |
| Icons | `public/favicon.svg`, `public/favicon.ico`, `public/apple-touch-icon.png`. |

## Dark sections

A block's **Section settings** can make it dark. Its `<section>` gets `data-tone="dark"` (see `Section.tsx`), and
anything inside can respond with the `in-data-[tone=dark]:` variant. Rich text turns `prose-invert`, and buttons
switch to their light-on-dark versions. A new component that sits in blocks should do the same.

## Checking a theme

The home page holds one of every block and variant, with placeholder content (`npm run seed:blocks` rebuilds it).
Check it at 375, 768, 1024 and 1280 wide, light and dark sections, after any change to the tokens.

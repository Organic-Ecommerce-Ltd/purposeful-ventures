/**
 * Seeds the dataset with original placeholder content for the site (SITE_NAME in sanity/siteConfig.ts), mirroring the
 * structure of a small organisation's site: site settings, pages (some nested), a global block and posts. It is the
 * fixture the tests run on. Don't import it into a dataset with real content: it replaces documents with the same ids.
 *
 *   npm run seed            build .seed/seed.ndjson and import it (replaces docs with the same ids)
 *   npm run seed -- --dry   only build .seed/seed.ndjson
 *
 * Importing uses `sanity datasets import`, which authenticates with your CLI login
 * (`npx sanity login`), so no write token is needed. Documents are published immediately.
 */
import {spawnSync} from 'node:child_process'
import {mkdirSync, writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {loadProjectEnv} from '../sanity/loadProjectEnv.ts'
import {BLOG_SLUG, HOME_SLUG} from '../sanity/pagePaths.ts'
import {BUTTON_STYLES, DECORATORS, findOption, TEXT_STYLES} from '../sanity/richTextOptions.ts'
import {SITE_NAME, SITE_SETTINGS_ID, SITE_SETTINGS_TYPE} from '../sanity/siteConfig.ts'

// The seed may only use what the Studio offers (sanity/richTextOptions.ts), so seeded content is always
// content an editor could have made, and is always rendered.
const oneOf = (options, value, what) => {
  if (!findOption(options, value)) {
    throw new Error(`Seed: "${value}" is not a ${what} the Studio offers (see sanity/richTextOptions.ts).`)
  }
  return value
}

// ---------------------------------------------------------------------------------------
// Tiny Portable Text builder. Keys are deterministic, so re-seeding replaces cleanly.
// Inline markup in text: **bold**, *italic*, [label](/path)
// ---------------------------------------------------------------------------------------

let counter = 0
const key = (prefix) => `${prefix}${(++counter).toString(36).padStart(4, '0')}`

// Inline markup:  **bold**  *italic*  [label](/url)  and {kind|text} where kind is one of
//   u                                               underline
//   page:<path>  page:<path>#<section>              link to a page (or a section of it)
//   post:<slug>                                     link to a post
const DECORATOR_ALIASES = {
  u: 'underline',
}

function block(style, text, extra = {}) {
  oneOf(TEXT_STYLES, style, 'text style')
  const markDefs = []
  const children = []
  const push = (value, marks = []) => {
    if (value) children.push({_type: 'span', _key: key('s'), text: value, marks})
  }
  const annotate = (def) => {
    const defKey = key('l')
    markDefs.push({_key: defKey, ...def})
    return defKey
  }

  const inline = /\{([a-z-]+(?::[a-z0-9/#-]+)?)\|(.+?)\}|\*\*(.+?)\*\*|\*(.+?)\*|\[(.+?)\]\((.+?)\)/g
  let last = 0
  let match
  while ((match = inline.exec(text))) {
    push(text.slice(last, match.index))
    if (match[1]) {
      const [kind, arg] = match[1].split(':')
      const label = match[2]
      if (DECORATOR_ALIASES[kind]) push(label, [oneOf(DECORATORS, DECORATOR_ALIASES[kind], 'mark')])
      else if (kind === 'page') {
        // {page:portfolio|...}, {page:style-guide#a-heading|...}
        const [path, anchor] = arg.split('#')
        push(label, [annotate({...pageLink(path), ...(anchor ? {anchor} : {})})])
      } else if (kind === 'post') {
        push(label, [annotate(internalLink({_type: 'reference', _ref: `post-${arg}`}))])
      } else throw new Error(`Unknown seed markup: {${match[1]}|...}`)
    } else if (match[3]) push(match[3], ['strong'])
    else if (match[4]) push(match[4], ['em'])
    else push(match[5], [annotate(markdownLink(match[6]))])
    last = inline.lastIndex
  }
  push(text.slice(last))
  if (children.length === 0) push('')

  return {_type: 'block', _key: key('b'), style, children, markDefs, ...extra}
}

const h1 = (text) => block('h1', text)
const h2 = (text) => block('h2', text)
const h3 = (text) => block('h3', text)
const h4 = (text) => block('h4', text)
const p = (text) => block('normal', text)
const eyebrow = (text) => block('eyebrow', text)
const lead = (text) => block('lead', text)
const small = (text) => block('small', text)
/** A quote: the words, and who said them. */
const quote = (text, name, role, organisation) => ({_type: 'quote', _key: key('q'), quote: text, name, role, organisation})
const stat = (number, label, source) => ({_type: 'stat', _key: key('n'), number, label, source})
const button = (label, path, style = 'primary') => ({
  _type: 'button',
  _key: key('u'),
  label,
  style: oneOf(BUTTON_STYLES, style, 'button style'),
  link: pageLink(path),
})
/** Buttons side by side (one or two). */
const buttons = (...items) => ({_type: 'buttonGroup', _key: key('g'), buttons: items})
/** A card grid in rich text: cards linking to pages, with their own title and text. */
const cards = (columns, items) => ({
  _type: 'cards',
  _key: key('k'),
  columns,
  items: items.map(([title, text, path]) => ({_type: 'card', _key: key('c'), title, text, link: pageLink(path)})),
})
const bullets = (items) => items.map((text) => block('normal', text, {listItem: 'bullet', level: 1}))
const steps = (items) => items.map((text) => block('normal', text, {listItem: 'number', level: 1}))

const textBlock = (...content) => ({_type: 'textBlock', _key: key('t'), content: content.flat()})

/** A global block: one block, made once under Global blocks and placed on any number of pages. */
const globalBlockId = (name) => `global-${name}`
const globalBlock = (name, title, block) => ({_id: globalBlockId(name), _type: 'globalBlock', title, block: [block]})
/** A global block placed on a page: the page builder stores a reference to it. */
const placeGlobalBlock = (name) => ({_type: 'reference', _key: key('r'), _ref: globalBlockId(name)})

// ---------------------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------------------

const pageId = (slug) => `page-${slug.replaceAll('/', '-')}`
const pageRef = (slug) => ({_type: 'reference', _ref: pageId(slug)})
const internalLink = (reference) => ({_type: 'link', linkType: 'internal', internal: reference})
const pageLink = (slug) => internalLink(pageRef(slug))
/** `[label](...)` in seed text: an email, a phone number, or an address. */
const markdownLink = (href) =>
  href.startsWith('mailto:')
    ? {_type: 'link', linkType: 'email', email: href.slice('mailto:'.length)}
    : href.startsWith('tel:')
      ? {_type: 'link', linkType: 'phone', phone: href.slice('tel:'.length)}
      : {_type: 'link', linkType: 'url', url: href}

// `path` is the page's full URL path ('portfolio/case-studies'). Pages nest through a `parent`
// reference and store only their own last segment as the slug; the URL is built from the chain.
const page = ({path, title, blocks, description}) => {
  const segments = path.split('/')
  const parentPath = segments.slice(0, -1).join('/')
  return {
    _id: pageId(path),
    _type: 'page',
    title,
    ...(parentPath ? {parent: pageRef(parentPath)} : {}),
    slug: {_type: 'slug', current: segments.at(-1)},
    pageBuilder: blocks,
    ...(description ? {seo: {_type: 'seo', description}} : {}),
  }
}

const post = ({slug, title, publishedAt, excerpt, body}) => ({
  _id: `post-${slug}`,
  _type: 'post',
  title,
  slug: {_type: 'slug', current: slug},
  publishedAt,
  excerpt,
  body: body.flat(),
})

const child = (label, slug) => ({
  _type: 'linkWithLabel',
  _key: key('c'),
  label,
  link: pageLink(slug),
})

const navItem = (label, link, children) => ({
  _type: 'navItem',
  _key: key('n'),
  label,
  ...(link ? {link} : {}),
  ...(children ? {children} : {}),
})

export function buildDocuments() {
  counter = 0

  const siteSettings = {
    _id: SITE_SETTINGS_ID,
    _type: SITE_SETTINGS_TYPE,
    title: SITE_NAME,
    headerNav: [
      navItem('Home', pageLink(HOME_SLUG)),
      navItem('Our Work', undefined, [
        child('Portfolio', 'portfolio'),
        child('Case Studies', 'portfolio/case-studies'),
      ]),
      navItem('The Tech', undefined, [
        child('Overview', 'the-tech'),
        child('Beacon', 'the-tech/beacon'),
        child('Compass', 'the-tech/compass'),
        child('Lantern', 'the-tech/lantern'),
      ]),
      navItem('Podcast', pageLink('podcast')),
      // The blog index is not a page document, so it is linked by path.
      navItem('Blog', pageLink(BLOG_SLUG)),
      navItem('Contact', pageLink('contact')),
    ],
    headerCta: {_type: 'linkWithLabel', label: 'Get in touch', link: pageLink('contact')},
    footer: {
      ctaHeading: 'Placeholder closing call to action',
      ctaLink: {_type: 'linkWithLabel', label: 'Contact us', link: pageLink('contact')},
      socialLinks: [
        {_type: 'socialLink', _key: key('o'), label: 'Instagram', url: 'https://www.instagram.com/'},
        {_type: 'socialLink', _key: key('o'), label: 'LinkedIn', url: 'https://www.linkedin.com/'},
        {_type: 'socialLink', _key: key('o'), label: 'YouTube', url: 'https://www.youtube.com/'},
      ],
      copyright: `${SITE_NAME}. Placeholder content.`,
      privacyPage: pageRef('privacy'),
    },
  }

  // Made once, and placed on each product page below: edit it once and all three follow.
  const globalBlocks = [
    globalBlock(
      'book-a-demo',
      'Book a demo',
      textBlock(
        h2('See it *in action*'),
        p(
          'A placeholder global block: one block, placed on every product page. Edit it once under **Global blocks** in the Studio and each page that uses it follows.',
        ),
        buttons(button('Book a demo', 'contact')),
      ),
    ),
  ]

  const pages = [
    page({
      path: HOME_SLUG,
      title: 'Home',
      description: `Placeholder description for the ${SITE_NAME} home page.`,
      blocks: [
        textBlock(
          h4('Placeholder eyebrow'),
          h1('Page title in a few *words*'),
          p(
            `Placeholder introduction for ${SITE_NAME}. Replace this copy in the Studio.`,
          ),
          p('**Bold words** and plain words, as placeholder copy.'),
        ),
        textBlock(
          h4('What we do'),
          h2('Four *simple* steps'),
          p(
            'A placeholder paragraph introducing a short process.',
          ),
          steps([
            '**Listen.** Placeholder step one.',
            '**Shape.** Insight becomes one clear, confident story.',
            '**Make.** Brand, film, copy and a website to carry it.',
            '**Launch.** We ship, measure and keep improving.',
          ]),
        ),
        textBlock(
          h2('Work that *moves* people'),
          p(
            'Placeholder paragraph with *emphasis*, introducing the work below.',
          ),
          p('Explore the [portfolio](/portfolio), or read a [case study](/portfolio/case-studies).'),
        ),
        textBlock(
          quote(
            'Placeholder quote from a partner organisation, kept to around thirty words so it reads at a glance.',
            undefined,
            'Role',
            'Fictional Academy (placeholder)',
          ),
        ),
      ],
    }),
    page({
      path: 'portfolio',
      title: 'Portfolio',
      blocks: [
        textBlock(
          h4('Our work'),
          h1('Selected *work*'),
          p('A few placeholder projects to show how this page could look. Replace them with your own.'),
        ),
        textBlock(
          h2('Recent *projects*'),
          bullets([
            'Fictional Academy: a new brand and website',
            'Placeholder project one',
            'Placeholder project two',
          ]),
          p('Want the full story behind one of them? Read the [case studies](/portfolio/case-studies).'),
        ),
      ],
    }),
    page({
      path: 'portfolio/case-studies',
      title: 'Case Studies',
      blocks: [
        textBlock(
          h4('Case studies'),
          h1('From brief to *result*'),
          p('Placeholder case study layout: a headline, an intro and a few short sections.'),
        ),
        textBlock(
          h2('The Fictional Academy *story*'),
          h3('The brief'),
          p('Placeholder summary of the challenge.'),
          h3('What we did'),
          p('We ran listening sessions, wrote a new story, filmed a short series and rebuilt the website.'),
          h3('The result'),
          p('Placeholder summary of the outcome.'),
        ),
      ],
    }),
    // Three levels deep: /portfolio/case-studies/fictional-academy
    page({
      path: 'portfolio/case-studies/fictional-academy',
      title: 'Fictional Academy',
      blocks: [
        textBlock(
          h4('Case study'),
          h1('Fictional *Academy*'),
          p('A placeholder case study that lives three levels deep: Portfolio, then Case Studies, then this page.'),
        ),
        textBlock(
          h2('The *brief*'),
          p(
            'Pages nest through a parent page, so this one is /portfolio/case-studies/fictional-academy. Move it under another parent in the Studio and its URL follows.',
          ),
        ),
      ],
    }),
    page({
      path: 'the-tech',
      title: 'The Tech',
      blocks: [
        textBlock(
          h4('The tech'),
          h1('The *tech*'),
          p(
            'A placeholder section page. Its three products are nested underneath it as child pages: Beacon, Compass and Lantern.',
          ),
        ),
        textBlock(
          h2('Three *tools*'),
          bullets([
            '[Beacon](/the-tech/beacon): placeholder product one',
            '[Compass](/the-tech/compass): see which parts of the story land',
            '[Lantern](/the-tech/lantern): score how clearly you tell it',
          ]),
        ),
      ],
    }),
    page({
      path: 'the-tech/beacon',
      title: 'Beacon',
      blocks: [
        textBlock(
          h4('The tech'),
          h1('*Beacon*'),
          p(
            'A placeholder product page.',
          ),
        ),
        textBlock(
          h2('What it *does*'),
          bullets([
            'Placeholder feature one',
            'Shapes them into a consistent, on-brand narrative',
            'Publishes them to your website and social channels',
          ]),
        ),
        placeGlobalBlock('book-a-demo'),
      ],
    }),
    page({
      path: 'the-tech/compass',
      title: 'Compass',
      blocks: [
        textBlock(
          h4('The tech'),
          h1('*Compass*'),
          p(
            'A placeholder product page.',
          ),
        ),
        textBlock(
          h2('What it *shows*'),
          bullets([
            'Placeholder feature two',
            'Placeholder feature three',
            'Where your message is clear, and where it isn’t',
          ]),
        ),
        placeGlobalBlock('book-a-demo'),
      ],
    }),
    page({
      path: 'the-tech/lantern',
      title: 'Lantern',
      blocks: [
        textBlock(
          h4('The tech'),
          h1('*Lantern*'),
          p('A placeholder product page.'),
        ),
        textBlock(
          h2('How it *scores*'),
          steps([
            '**Read.** We review your site, prospectus and social channels.',
            '**Score.** Each area is rated for clarity and consistency.',
            '**Plan.** You get a short, practical list of what to fix first.',
          ]),
        ),
        placeGlobalBlock('book-a-demo'),
      ],
    }),
    page({
      path: 'podcast',
      title: 'Podcast',
      blocks: [
        textBlock(
          h4('Podcast'),
          h1('The *podcast*'),
          p('Placeholder introduction. Placeholder episodes below.'),
        ),
        textBlock(
          h2('Latest *episodes*'),
          bullets([
            'Episode 03: Placeholder title',
            'Episode 02: Placeholder title',
            'Episode 01: Placeholder title',
          ]),
        ),
      ],
    }),
    // The blog is a page like any other: this content, then the posts, listed below it.
    page({
      path: BLOG_SLUG,
      title: 'Blog',
      description: 'Placeholder posts.',
      blocks: [
        textBlock(
          h1('The *blog*'),
          p(
            'Placeholder posts. This introduction is the blog page’s own content: edit it in the Studio, and the posts follow below.',
          ),
        ),
      ],
    }),
    page({
      path: 'contact',
      title: 'Contact',
      description: `Get in touch with ${SITE_NAME}.`,
      blocks: [
        textBlock(
          h4('Contact'),
          h1('Let’s *talk*'),
          p(
            'Placeholder copy: add real contact details in the Studio.',
          ),
        ),
        textBlock(
          h2('Say *hello*'),
          p('Email: hello@example.com (placeholder)'),
          p('Phone: +00 0000 000000 (placeholder)'),
        ),
      ],
    }),
    page({
      path: 'style-guide',
      title: 'Style guide',
      description: 'Everything the text editor can do, on one page.',
      blocks: [
        textBlock(
          eyebrow('Style guide'),
          h1('Everything the text editor can do'),
          lead(
            'A live reference for editors and designers: every style, mark, link and component the text editor offers. Edit this page to see how each one is built.',
          ),
        ),
        textBlock(
          h2('Headings and paragraphs'),
          h3('A third-level heading'),
          lead('A lead paragraph is larger, for an introduction under a heading.'),
          p('A normal paragraph, with **bold**, *italic* and {u|underlined} words.'),
          small('Small print for terms, credits and footnotes. Quieter than the body text.'),
          eyebrow('An eyebrow'),
          h4('A fourth-level heading'),
          p('An eyebrow is the small line above a section heading.'),
        ),
        textBlock(
          h2('Lists'),
          bullets([
            'A bullet list is for things in no particular order',
            'It keeps a clear rhythm',
            'And stays readable',
          ]),
          steps(['A numbered list is for steps', 'In the order they happen', 'Good for a process']),
        ),
        textBlock(
          h2('Links and buttons'),
          p(
            'A link to a page, {page:portfolio|which follows the page if it moves}, or to {page:style-guide#lists|a section of one}. A link to a post, {post:five-questions-every-open-day-should-answer|which works the same way}. An external [web address](https://example.com).',
          ),
          p(
            'An email, [hello@example.com](mailto:hello@example.com), and a phone number, [+44 20 7946 0000](tel:+44 20 7946 0000), written as people write them.',
          ),
          buttons(button('Primary button', 'contact', 'primary'), button('Secondary button', 'portfolio', 'secondary')),
        ),
        textBlock(
          h2('Components between paragraphs'),
          quote(
            'A quote, with who said it. Around thirty words, so it reads at a glance.',
            'Alex Example',
            'Role',
            'Fictional Academy',
          ),
          stat('120+', 'Stat label in a few words', 'Source, year'),
          cards('3', [
            ['Portfolio', 'A card links to a page, with its own title and text.', 'portfolio'],
            ['The tech', 'Card grids sit between paragraphs too.', 'the-tech'],
            ['Contact', 'Or as a block of their own.', 'contact'],
          ]),
          p('Media (images and videos) and embeds can be added between paragraphs too.'),
        ),
      ],
    }),
    page({
      path: 'privacy',
      title: 'Privacy',
      blocks: [
        textBlock(
          h1('Privacy *policy*'),
          p('Placeholder privacy policy. Replace this with your own text before launch.'),
        ),
        textBlock(
          h2('What we *collect*'),
          p('Describe the information you collect, why you collect it, and how long you keep it.'),
          h2('Your *rights*'),
          p('Explain how people can ask to see, correct or delete their information.'),
        ),
      ],
    }),
  ]

  const posts = [
    post({
      slug: 'five-questions-every-open-day-should-answer',
      title: 'Placeholder post one',
      publishedAt: '2026-09-28T09:00:00.000Z',
      excerpt: 'Placeholder excerpt for the first post.',
      body: [
        p(
          'This is placeholder content for a blog post.',
        ),
        h2('The questions *behind* the questions'),
        bullets([
          'List item one',
          'List item two',
          'List item three',
        ]),
        quote('A short placeholder quote.'),
        p('Replace this copy with your own writing in the Studio.'),
      ],
    }),
    post({
      slug: 'why-your-school-website-is-an-admissions-tool',
      title: 'Placeholder post two',
      publishedAt: '2026-09-12T09:00:00.000Z',
      excerpt: 'Placeholder excerpt for the second post.',
      body: [
        p(
          'This is placeholder content for a blog post.',
        ),
        h2('A placeholder *heading*'),
        p('A placeholder paragraph.'),
        h3('Three quick checks'),
        steps([
          'Step one',
          'Step two',
          'Step three',
        ]),
      ],
    }),
    post({
      slug: 'notes-from-the-studio-telling-a-school-story-on-film',
      title: 'Placeholder post three',
      publishedAt: '2026-08-30T09:00:00.000Z',
      excerpt: 'Placeholder excerpt for the third post.',
      body: [
        p('This is placeholder content for a blog post.'),
        h2('Another placeholder *heading*'),
        p(
          'A placeholder paragraph.',
        ),
        quote('A short placeholder quote.'),
        p('Swap this copy for your own and add a main image in the Studio.'),
      ],
    }),
  ]

  return [siteSettings, ...globalBlocks, ...pages, ...posts]
}

// ---------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------

function main() {
  loadProjectEnv()

  const dry = process.argv.includes('--dry')
  const documents = buildDocuments()

  mkdirSync('.seed', {recursive: true})
  const file = '.seed/seed.ndjson'
  writeFileSync(file, documents.map((doc) => JSON.stringify(doc)).join('\n') + '\n')
  console.log(`Wrote ${documents.length} documents to ${file}`)

  if (dry) return

  const {SANITY_PROJECT_ID: projectId, SANITY_DATASET: dataset} = process.env
  if (!projectId || !dataset) {
    console.error('\nSANITY_PROJECT_ID and SANITY_DATASET must be set (see .env.example).')
    process.exit(1)
  }

  console.log(`Importing into ${projectId} / ${dataset} (this replaces documents with the same ids)...`)
  const result = spawnSync(
    'npx',
    ['--no-install', 'sanity', 'datasets', 'import', file, '--dataset', dataset, '--replace'],
    {stdio: 'inherit'},
  )

  if (result.status !== 0) {
    console.error('\nImport failed. If it says you are not logged in, run `npx sanity login` and try again.')
    process.exit(result.status ?? 1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()

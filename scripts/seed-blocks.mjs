/**
 * The block library: the home page with one of every page builder block (and each variant), filled with the
 * wireframes' placeholder copy, plus the tags, case studies, announcements, reports, organisations, people and
 * testimonials the feeds, logo wall and people grid fill themselves from. Apart from the home page, everything it
 * makes has an id starting `demo-`, and running it again replaces only those documents and the home page.
 *
 *   npm run seed:blocks            build .seed/blocks.ndjson (and placeholder images) and import it
 *   npm run seed:blocks -- --dry   only build them
 *
 * IT REPLACES THE HOME PAGE (`page-home`) WHOLE. Importing uses `sanity datasets import` with your CLI login
 * (`npx sanity login`); documents are published immediately.
 */
import {spawnSync} from 'node:child_process'
import {mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {deflateSync} from 'node:zlib'
import {loadProjectEnv} from '../sanity/loadProjectEnv.ts'

const SEED_DIR = '.seed'
const IMAGE_DIR = `${SEED_DIR}/placeholders`

let counter = 0
const key = (prefix = 'k') => `${prefix}${(++counter).toString(36).padStart(4, '0')}`

// ---------------------------------------------------------------------------------------
// Rich text
// ---------------------------------------------------------------------------------------

const block = (style, text, extra = {}) => ({
  _type: 'block',
  _key: key('b'),
  style,
  markDefs: [],
  children: [{_type: 'span', _key: key('s'), text, marks: []}],
  ...extra,
})
const eyebrow = (text) => block('eyebrow', text)
const h1 = (text) => block('h1', text)
const h2 = (text) => block('h2', text)
const h3 = (text) => block('h3', text)
const p = (text) => block('normal', text)
const lead = (text) => block('lead', text)
const bullets = (items) => items.map((text) => block('normal', text, {listItem: 'bullet', level: 1}))
const url = (href) => ({_type: 'link', linkType: 'url', url: href})
const button = (label, href, style = 'primary') => ({_type: 'button', _key: key('u'), label, style, link: url(href)})
const buttons = (...items) => ({_type: 'buttonGroup', _key: key('g'), buttons: items})
const linkWithLabel = (label, href) => ({_type: 'linkWithLabel', label, link: url(href)})

const LOREM =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'

// ---------------------------------------------------------------------------------------
// Placeholder images: plain grey PNGs, written once and uploaded by the import
// ---------------------------------------------------------------------------------------

const CRC_TABLE = Array.from({length: 256}, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buffer) => {
  let c = 0xffffffff
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** A grey PNG, darker where the frame is, so its shape shows. */
function placeholderPng(width, height, shade = 0xdd) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bit depth
  header[9] = 0 // greyscale
  const rows = Buffer.alloc((width + 1) * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const edge = x < 4 || y < 4 || x >= width - 4 || y >= height - 4
      const diagonal =
        Math.abs(x * height - y * width) < width * 2 || Math.abs((width - x) * height - y * width) < width * 2
      rows[y * (width + 1) + 1 + x] = edge || diagonal ? shade - 0x30 : shade
    }
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([
    signature,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const IMAGES = {
  wide: [1600, 900],
  landscape: [1600, 1200],
  square: [800, 800],
  logo: [400, 200],
}

/** A `responsiveImage` whose desktop image the import uploads from the placeholder file. */
const image = (shape, alt, extra = {}) => ({
  _type: 'responsiveImage',
  desktopImage: {
    _type: 'image',
    alt,
    _sanityAsset: `image@${pathToFileURL(resolve(IMAGE_DIR, `${shape}.png`)).href}`,
  },
  fitImage: true,
  lazyLoad: true,
  ...extra,
})
/** A `media` image; `extra` (such as a caption) goes on the image. */
const media = (shape, alt, extra = {}) => ({_type: 'media', kind: 'image', image: image(shape, alt, extra)})

// ---------------------------------------------------------------------------------------
// Content documents
// ---------------------------------------------------------------------------------------

const ref = (id) => ({_type: 'reference', _ref: id, _key: key('r')})
const tagId = (slug) => `demo-tag-${slug}`
const tag = (slug, title, group) => ({_id: tagId(slug), _type: 'tag', title, group})

const TAGS = [
  tag('children-and-families', 'Children & Families', 'portfolio'),
  tag('maths', 'Maths', 'portfolio'),
  tag('music-and-arts', 'Music & Arts', 'portfolio'),
  tag('edtech-and-ai', 'EdTech & AI', 'portfolio'),
  tag('incubate', 'Incubate', 'support'),
  tag('fund', 'Fund', 'support'),
]

const story = (slug, title, portfolio, date, outcome) => ({
  _id: `demo-case-study-${slug}`,
  _type: 'caseStudy',
  title,
  slug: {_type: 'slug', current: `demo-${slug}`},
  date,
  summary: 'One or two sentences on the organisation and the change it made. Placeholder copy.',
  media: media('landscape', `Placeholder image for ${title}`),
  quote: 'Pull quote from the partner organisation that sums up the change.',
  outcome,
  tags: [ref(tagId(portfolio)), ref(tagId('incubate'))],
  pageBuilder: [
    {_type: 'textBlock', _key: key('t'), width: 'narrow', content: [h2('The story'), p(LOREM), p(LOREM), p(LOREM)]},
  ],
})

const CASE_STUDIES = [
  story('reset', 'Featured case study title', 'children-and-families', '2026-10-01', 'Short quote or one line outcome'),
  story('maths-hub', 'Case study title', 'maths', '2026-09-01', 'Short quote or one line outcome'),
  story('orchestra', 'Case study title', 'music-and-arts', '2026-08-01', 'Short quote or one line outcome'),
  story('tutor-ai', 'Case study title', 'edtech-and-ai', '2026-07-02', 'Short quote or one line outcome'),
]

const ANNOUNCEMENTS = ['2026-11-12', '2026-10-20', '2026-09-14', '2026-08-02'].map((date, i) => ({
  _id: `demo-announcement-${i + 1}`,
  _type: 'announcement',
  title: 'Item title on one line',
  slug: {_type: 'slug', current: `demo-announcement-${i + 1}`},
  date,
  summary: 'Placeholder announcement.',
  tags: [ref(tagId(['maths', 'children-and-families', 'music-and-arts', 'edtech-and-ai'][i]))],
  pageBuilder: [{_type: 'textBlock', _key: key('t'), content: [p(LOREM), p(LOREM)]}],
}))

const REPORTS = ['2026-06-01', '2025-11-01'].map((date, i) => ({
  _id: `demo-report-${i + 1}`,
  _type: 'report',
  title: `Placeholder report ${i + 1}`,
  date,
  summary: 'Placeholder report. Upload the PDF in the Studio.',
  tags: [ref(tagId('fund'))],
}))

const ORGANISATIONS = Array.from({length: 12}, (_, i) => ({
  _id: `demo-organisation-${i + 1}`,
  _type: 'organisation',
  title: i < 10 ? `Placeholder Trust ${i + 1}` : `Anonymous funder ${i - 9}`,
  logo: image('logo', `Placeholder logo ${i + 1}`),
  organisationType: i % 3 === 2 ? 'partner' : 'funder',
  visibility: i < 10 ? 'listed' : 'anonymised',
}))

const PEOPLE = [
  ['Full name', 'Chief Executive', ['management']],
  ['Full name', 'Director of Programmes', ['management']],
  ['Full name', 'Finance Director', ['management']],
  ['Full name', 'Head of Incubation', ['incubation']],
  ['Full name', 'Incubation Lead', ['incubation']],
  ['Full name', 'CEO, Portfolio Organisation', ['ceos']],
  ['Full name', 'CEO, Portfolio Organisation', ['ceos']],
  ['Full name', 'Chair of Trustees', ['trustees']],
].map(([title, role, groups], i) => ({
  _id: `demo-person-${i + 1}`,
  _type: 'person',
  title,
  role,
  groups,
  photo: image('square', `Placeholder photo ${i + 1}`),
  optIn: true,
  order: i,
}))

const TESTIMONIALS = [1, 2, 3].map((n) => ({
  _id: `demo-testimonial-${n}`,
  _type: 'testimonial',
  quote: 'Short quote from a funder or partner organisation, kept to around thirty words so it reads at a glance.',
  name: 'Name',
  role: 'Role',
  organisation: 'Organisation',
}))

// ---------------------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------------------

const section = (type, fields) => ({_type: type, _key: key('x'), ...fields})
const header = (eyebrowText, heading, standfirst) => [
  eyebrow(eyebrowText),
  h2(heading),
  ...(standfirst ? [p(standfirst)] : []),
]

const PAGE = {
  _id: 'page-home',
  _type: 'page',
  title: 'Home',
  slug: {_type: 'slug', current: 'home'},
  seo: {_type: 'seo', description: 'Placeholder description for the Purposeful Ventures home page.'},
  pageBuilder: [
    section('hero', {
      variant: 'text',
      content: [
        eyebrow('B01 · Hero · text'),
        h1('Page title in a few words'),
        lead(`Standfirst: one sentence on what this page answers. ${LOREM}`),
        buttons(button('Primary action', '/contact'), button('Secondary action', '/about-us', 'secondary')),
      ],
    }),
    section('hero', {
      variant: 'split',
      content: [
        eyebrow('B01 · Hero · split'),
        h1('Page title in a few words'),
        p(LOREM),
        buttons(button('Primary action', '/contact')),
      ],
      media: media('landscape', 'Placeholder image or video, 4:3'),
    }),
    section('hero', {
      variant: 'media',
      content: [
        eyebrow('B01 · Hero · media'),
        h1('Purpose and mission in one line'),
        p(`What Purposeful Ventures does and why, in plain words. ${LOREM}`),
        buttons(button('Our approach', '/our-approach')),
      ],
      media: media('wide', 'Placeholder full-bleed image'),
    }),
    section('textMedia', {
      content: [...header('B02 · Text and media', 'Heading for this section'), p(LOREM), p(LOREM)],
      media: media('landscape', 'Placeholder media, 4:3'),
      mediaPosition: 'right',
      ratio: '50-50',
      verticalAlign: 'center',
    }),
    section('textMedia', {
      content: [...header('B02 · Text and media · media left, 60/40', 'Heading for this section'), p(LOREM)],
      media: media('landscape', 'Placeholder media, 4:3'),
      mediaPosition: 'left',
      ratio: '60-40',
      verticalAlign: 'top',
      settings: {_type: 'sectionSettings', background: 'light'},
    }),
    section('textBlock', {
      width: 'narrow',
      content: [
        eyebrow('B03 · Rich text'),
        h2('Heading 2'),
        p(`${LOREM} ${LOREM}`),
        h3('Heading 3'),
        ...bullets(['List item one', 'List item two', 'List item three']),
        {
          _type: 'quote',
          _key: key('q'),
          quote: 'A quote dropped into the text: around thirty words, so it reads at a glance.',
          name: 'Name',
          role: 'Role',
          organisation: 'Organisation',
        },
        {_type: 'stat', _key: key('n'), number: '120+', label: 'Stat label in a few words', source: 'Source, year'},
        media('wide', 'Placeholder image in the text', {caption: 'Media can sit between paragraphs, with a caption.'}),
        buttons(button('Primary action', '/contact'), button('Secondary action', '/about-us', 'secondary')),
        {
          _type: 'cards',
          _key: key('k'),
          columns: '2',
          items: [
            {
              _type: 'card',
              _key: key('c'),
              title: 'A card grid in the text',
              text: 'Card grids can sit between paragraphs too.',
              link: url('/our-work'),
            },
            {
              _type: 'card',
              _key: key('c'),
              title: 'Second card',
              text: 'Each links to a page or an address.',
              link: url('/contact'),
            },
          ],
        },
      ],
    }),
    ...['3', '4'].map((columns) =>
      section('cardGrid', {
        content: header(
          `B04 · Card grid · ${columns} columns`,
          'Section heading',
          'Optional standfirst, one or two sentences that set up the section.',
        ),
        columns,
        items: Array.from({length: Number(columns)}, (_, i) => ({
          _type: 'card',
          _key: key('c'),
          title: `Tile ${i + 1}`,
          text: LOREM,
          link: url('/our-approach'),
          ...(columns === '3' ? {} : {media: media('landscape', `Placeholder card image ${i + 1}`)}),
        })),
      }),
    ),
    section('contentFeed', {
      content: header('B05 · Content feed · grid', 'Latest case studies'),
      docType: 'caseStudy',
      layout: 'grid',
      source: 'auto',
      sort: 'newest',
      limit: 3,
      viewAll: linkWithLabel('View all case studies', '/our-work/case-studies'),
    }),
    section('contentFeed', {
      content: header('B05 · Content feed · list', 'Latest announcements'),
      docType: 'announcement',
      layout: 'list',
      source: 'auto',
      sort: 'newest',
      limit: 4,
      viewAll: linkWithLabel('All announcements', '/insights/announcements'),
      settings: {_type: 'sectionSettings', background: 'light'},
    }),
    section('featuredStories', {
      content: header('B06 · Featured stories', 'Our work in action'),
      source: 'auto',
      viewAll: linkWithLabel('All case studies', '/our-work/case-studies'),
    }),
    section('logoWall', {
      content: header('B07 · Logo wall', 'Our supporters', 'Optional line naming the confidence funders place in us.'),
      source: 'auto',
      showFilters: true,
      limit: 12,
      link: linkWithLabel('See all funders and partners', '/about-us/funders-and-partners'),
    }),
    section('quotes', {
      content: [eyebrow('B08 · Quotes')],
      items: TESTIMONIALS.map((testimonial) => ({...ref(testimonial._id)})),
      settings: {_type: 'sectionSettings', background: 'light'},
    }),
    section('stats', {
      content: header(
        'B09 · Stats',
        'Impact at a glance',
        'Optional standfirst, one or two sentences that set up the section.',
      ),
      items: [1, 2, 3].map(() => ({
        _type: 'stat',
        _key: key('n'),
        number: '120+',
        label: 'Stat label in a few words',
        source: 'Source, year',
      })),
      media: media('square', 'Placeholder infographic'),
    }),
    section('accordion', {
      content: header(
        'B11 · Accordion',
        'Accordion heading',
        'Optional standfirst, one or two sentences that set up the section.',
      ),
      items: ['Item heading', 'Item heading', 'Item heading', 'Item heading'].map((title, i) => ({
        _type: 'accordionItem',
        _key: key('a'),
        title: `${title} ${i + 1}`,
        content: [p(`${LOREM} Body is rich text, so links and documents can sit inside.`)],
      })),
    }),
    section('timeline', {
      content: header('B12 · Timeline', 'Our story', 'From Ark Ventures to today.'),
      items: ['2009', '2015', '2021', '2026'].map((year) => ({
        _type: 'timelineItem',
        _key: key('y'),
        year,
        title: 'Milestone title',
        content: [p(LOREM)],
      })),
      settings: {_type: 'sectionSettings', background: 'light'},
    }),
    section('peopleGrid', {
      content: header('B13 · People grid', 'Management Team'),
      groups: [],
      showFilter: true,
    }),
    section('embed', {
      content: header('B14 · Embed', 'Embed heading'),
      provider: 'other',
      url: 'https://example.com',
      title: 'Current opportunities',
      fallbackLink: linkWithLabel('See current opportunities', 'https://example.com'),
      consentNote: 'This shows content from another site. It loads once you accept cookies.',
    }),
    section('notice', {
      label: 'Important',
      tone: 'important',
      content: [
        p(
          'We do not accept unsolicited applications. Some dedicated funds run time bound open rounds, which we announce on this site.',
        ),
      ],
    }),
    section('ctaBanner', {
      content: [
        eyebrow('B10 · Call to action banner'),
        h2('Clear next step in a short heading'),
        p('One line that tells the visitor why to act now.'),
        buttons(button('Get in touch', '/contact'), button('Secondary route', '/our-approach', 'secondary')),
      ],
    }),
  ],
}

/** Every document the block library needs, the page last. */
export function buildBlockLibrary() {
  counter = 0
  return [...TAGS, ...ORGANISATIONS, ...CASE_STUDIES, ...ANNOUNCEMENTS, ...REPORTS, ...PEOPLE, ...TESTIMONIALS, PAGE]
}

function main() {
  loadProjectEnv()
  const dry = process.argv.includes('--dry')

  mkdirSync(IMAGE_DIR, {recursive: true})
  for (const [name, [width, height]] of Object.entries(IMAGES)) {
    writeFileSync(`${IMAGE_DIR}/${name}.png`, placeholderPng(width, height))
  }
  const documents = buildBlockLibrary()
  const file = `${SEED_DIR}/blocks.ndjson`
  writeFileSync(file, documents.map((doc) => JSON.stringify(doc)).join('\n') + '\n')
  console.log(`Wrote ${documents.length} documents to ${file}, and placeholder images to ${IMAGE_DIR}`)
  if (dry) return

  const {SANITY_PROJECT_ID: projectId, SANITY_DATASET: dataset} = process.env
  if (!projectId || !dataset) {
    console.error('\nSANITY_PROJECT_ID and SANITY_DATASET must be set (see .env.example).')
    process.exit(1)
  }
  console.log(`Importing into ${projectId} / ${dataset} (replaces the home page and the demo- documents)...`)
  const result = spawnSync(
    'npx',
    ['--no-install', 'sanity', 'datasets', 'import', file, '--dataset', dataset, '--replace', '--allow-failing-assets'],
    {stdio: 'inherit'},
  )
  if (result.status !== 0) {
    console.error('\nImport failed. If it says you are not logged in, run `npx sanity login` and try again.')
    process.exit(result.status ?? 1)
  }
  console.log('\nDone: see the home page.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()

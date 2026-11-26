import {AddIcon} from '@sanity/icons/Add'
import {CogIcon} from '@sanity/icons/Cog'
import {ComposeIcon} from '@sanity/icons/Compose'
import {DocumentIcon} from '@sanity/icons/Document'
import {DocumentsIcon} from '@sanity/icons/Documents'
import {EarthGlobeIcon} from '@sanity/icons/EarthGlobe'
import {FolderIcon} from '@sanity/icons/Folder'
import {LinkIcon} from '@sanity/icons/Link'
import {ThListIcon} from '@sanity/icons/ThList'
import {TransferIcon} from '@sanity/icons/Transfer'
import {map} from 'rxjs'
import type {
  DefaultDocumentNodeResolver,
  ListItemBuilder,
  StructureBuilder,
  StructureResolver,
  StructureResolverContext,
} from 'sanity/structure'
import {AddressesView} from '../components/AddressesView'
import {LINKABLE_TYPES} from '../pagePaths'
import {SITE_SETTINGS_ID, SITE_SETTINGS_TYPE} from '../siteConfig'
import {PAGE_TREE_QUERY, buildPageTree, type PageRow} from './pageTree'

/** Indents a page by its depth: "Portfolio", "↳ Case Studies", then "  ↳ Fictional Academy". */
const indent = (depth: number) => (depth === 0 ? '' : `${' '.repeat(depth - 1)}↳ `)

/**
 * The whole page hierarchy as one list: parents followed by their children, indented, with a
 * folder icon on pages that have children. It listens to the dataset, so it updates as pages are
 * created, moved or renamed (the pattern from Sanity's "dynamic structure" guide: a list built
 * from a live query).
 */
function pageTree(S: StructureBuilder, {documentStore}: StructureResolverContext): ListItemBuilder {
  return S.listItem()
    .id('page-tree')
    .title('Page tree')
    .icon(FolderIcon)
    .child(() =>
      documentStore.listenQuery(PAGE_TREE_QUERY, {}, {tag: 'page-tree'}).pipe(
        map((rows: PageRow[] | null) =>
          S.list()
            .id('page-tree-list')
            .title('Page tree')
            .menuItems([
              S.menuItem()
                .title('New page')
                .icon(AddIcon)
                .intent({type: 'create', params: [{type: 'page', template: 'page'}, {}]}),
            ])
            .items(
              buildPageTree(rows).map((entry) =>
                S.listItem()
                  .id(`tree-${entry.id}`)
                  // A ⚠ means the parent is missing or the parents loop: open it and fix the Parent page.
                  .title(`${indent(entry.depth)}${entry.title}${entry.detached ? ' ⚠' : ''}`)
                  .icon(entry.childCount > 0 ? FolderIcon : DocumentIcon)
                  // The default node, so a page opened here has the same tabs as anywhere else.
                  .child(S.defaultDocument({documentId: entry.id, schemaType: 'page'})),
              ),
            ),
        ),
      ),
    )
}

/** Site settings (singleton), Pages (tree, or flat A to Z), Posts, Global blocks, Redirects. */
export const structure: StructureResolver = (S, context) =>
  S.list()
    .title('Content')
    .items([
      S.listItem()
        .id(SITE_SETTINGS_ID)
        .title('Site settings')
        .icon(CogIcon)
        .child(S.document().schemaType(SITE_SETTINGS_TYPE).documentId(SITE_SETTINGS_ID).title('Site settings')),
      S.divider(),
      S.listItem()
        .id('pages')
        .title('Pages')
        .icon(DocumentsIcon)
        .child(
          S.list()
            .id('pages-menu')
            .title('Pages')
            .items([pageTree(S, context), S.documentTypeListItem('page').title('All pages (A to Z)').icon(ThListIcon)]),
        ),
      S.documentTypeListItem('post').title('Posts').icon(ComposeIcon),
      S.divider(),
      // Blocks made once and placed on any number of pages (sanity/schemaTypes/documents/globalBlock.ts).
      S.documentTypeListItem('globalBlock').title('Global blocks').icon(EarthGlobeIcon),
      // Content blocks pick from: case studies and announcements also have pages of their own.
      S.documentTypeListItem('caseStudy').title('Case studies'),
      S.documentTypeListItem('announcement').title('Announcements'),
      S.documentTypeListItem('report').title('Reports'),
      S.documentTypeListItem('organisation').title('Organisations'),
      S.documentTypeListItem('person').title('People'),
      S.documentTypeListItem('testimonial').title('Testimonials'),
      S.documentTypeListItem('tag').title('Tags'),
      S.divider(),
      S.documentTypeListItem('redirect').title('Redirects').icon(TransferIcon),
    ])

/**
 * The tabs a document opens with. Pages and posts get "Addresses" beside the form: the short and old
 * addresses that redirect to them (../components/AddressesView.tsx). Applies wherever a document opens,
 * from a list, a reference, a search or Presentation.
 */
export const defaultDocumentNode: DefaultDocumentNodeResolver = (S, {schemaType}) =>
  (LINKABLE_TYPES as readonly string[]).includes(schemaType)
    ? S.document().views([
        S.view.form(),
        S.view.component(AddressesView).id('addresses').title('Addresses').icon(LinkIcon),
      ])
    : S.document()

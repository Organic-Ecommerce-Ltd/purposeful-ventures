import {type RouteConfig, index, route} from '@react-router/dev/routes'
import {ANNOUNCEMENTS_PATH, BLOG_PATH, CASE_STUDIES_PATH, DRAFT_MODE_PATHS} from '../sanity/siteConfig.ts'

/** Route paths have no leading slash. */
const routePath = (path: string) => path.replace(/^\//, '')

export default [
  // `home` page is served at /
  index('routes/page.tsx', {id: 'routes/home'}),

  // Blog routes are defined before the page splat so they win.
  route(routePath(BLOG_PATH), 'routes/blog._index.tsx'),
  route(`${routePath(BLOG_PATH)}/:slug`, 'routes/blog.$slug.tsx'),

  // Case studies and announcements, below their index pages (which are ordinary pages).
  route(`${routePath(CASE_STUDIES_PATH)}/:slug`, 'routes/item.tsx', {id: 'routes/case-study'}),
  route(`${routePath(ANNOUNCEMENTS_PATH)}/:slug`, 'routes/item.tsx', {id: 'routes/announcement'}),

  // Presentation handshake: Studio opens the enable route to turn draft mode on.
  route(routePath(DRAFT_MODE_PATHS.enable), 'routes/api.draft-mode.enable.tsx'),
  route(routePath(DRAFT_MODE_PATHS.disable), 'routes/api.draft-mode.disable.tsx'),

  // Site search: the results page, and the JSON the search dialog asks as you type.
  route('search', 'routes/search.tsx'),
  route('api/search', 'routes/api.search.tsx'),

  // For search engines.
  route('sitemap.xml', 'routes/sitemap.tsx'),
  route('robots.txt', 'routes/robots.tsx'),

  // Any other path is a page, resolved by its full slug (nested slugs included).
  route('*', 'routes/page.tsx', {id: 'routes/page-splat'}),
] satisfies RouteConfig

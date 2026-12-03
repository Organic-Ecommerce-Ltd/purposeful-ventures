import type {Config} from '@react-router/dev/config'

export default {
  // Server-side render by default, to enable SPA mode set this to `false`
  ssr: true,

  // Send the whole route table with the page: the default ('lazy') costs a function invocation on most page
  // views, which only pays off with hundreds of routes, and this site has a handful.
  routeDiscovery: {mode: 'initial'},
} satisfies Config

import type {Config} from '@react-router/dev/config'

export default {
  // Server-side render by default, to enable SPA mode set this to `false`
  ssr: true,

  // Send the whole route table with the page. The default ('lazy') asks the server for it as links appear,
  // which costs a request (on Netlify, a function invocation) on most page views; that only pays off with
  // hundreds of routes. This site has a handful: every page goes through the one splat route.
  routeDiscovery: {mode: 'initial'},
} satisfies Config

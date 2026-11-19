/**
 * `npm run dev`: starts the site (React Router, port 5173) and the Studio (`sanity dev`) together.
 * The site proxies /studio to the Studio (see vite.config.ts), so you only ever open
 * http://localhost:5173 and http://localhost:5173/studio. The Studio's port is set in
 * sanity.cli.ts (STUDIO_DEV_PORT in sanity/siteConfig.ts), which `sanity dev` reads.
 *
 * Use `npm run dev:site` or `npm run dev:studio` to run either one alone.
 */
import {spawn} from 'node:child_process'
import {createRequire} from 'node:module'

const require = createRequire(import.meta.url)

// Run the real binaries with this Node, not through `npx`: a wrapper process would swallow
// signals and leave the servers (and their ports) running after you stop this script.
const bin = (pkg, name) => {
  const pkgJson = require.resolve(`${pkg}/package.json`)
  const {bin: bins} = require(pkgJson)
  const relative = typeof bins === 'string' ? bins : bins[name]
  return new URL(relative, new URL(`file://${pkgJson}`)).pathname
}

const processes = [
  // The site keeps the terminal's input, for Vite's shortcuts (h + enter shows them).
  {
    name: 'site',
    file: bin('@react-router/dev', 'react-router'),
    args: ['dev', ...process.argv.slice(2)],
    stdin: 'inherit',
  },
  // The Studio gets none. Given a terminal, `sanity dev` can stop to ask a question (such as whether to
  // upgrade to the version auto-updates serve), which never shows behind the prefixer below, so the
  // Studio would wait for an answer forever. Without a terminal it prints its notice and starts.
  {name: 'studio', file: bin('sanity', 'sanity'), args: ['dev'], stdin: 'ignore'},
]

const children = []
let stopping = false

function stopAll(code) {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill('SIGTERM')
  // Give them a moment to shut down cleanly, then leave regardless.
  setTimeout(() => {
    for (const child of children) child.kill('SIGKILL')
    process.exit(code)
  }, 2000).unref()
}

for (const {name, file, args, stdin} of processes) {
  const child = spawn(process.execPath, [file, ...args], {
    // Keep colours even though the output is piped through the prefixer below.
    env: {...process.env, FORCE_COLOR: '1'},
    stdio: [stdin, 'pipe', 'pipe'],
  })
  children.push(child)

  const prefix = `[${name}] `
  for (const [stream, out] of [
    [child.stdout, process.stdout],
    [child.stderr, process.stderr],
  ]) {
    let pending = ''
    stream.on('data', (chunk) => {
      const lines = (pending + chunk).split('\n')
      pending = lines.pop() ?? ''
      for (const line of lines) out.write(`${prefix}${line}\n`)
    })
    stream.on('end', () => pending && out.write(`${prefix}${pending}\n`))
  }

  child.on('exit', (code, signal) => {
    if (stopping) {
      // Everyone is on the way out: leave as soon as the last child has gone.
      if (children.every((c) => c.exitCode !== null || c.signalCode !== null)) process.exit(0)
      return
    }
    console.error(`\n[${name}] exited (${signal ?? `code ${code}`}). Stopping the other dev server.`)
    stopAll(code ?? 1)
  })
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stopAll(0))
// If this script is killed outright, don't leave the servers behind.
process.on('exit', () => {
  for (const child of children) child.kill('SIGKILL')
})

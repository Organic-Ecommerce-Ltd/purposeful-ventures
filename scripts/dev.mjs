/** `npm run dev`: the site and the Studio together (`npm run dev:site` or `dev:studio` for one alone). */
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
  // The Studio gets none: given a terminal, `sanity dev` can stop to ask a question that never shows
  // behind the prefixer, and would wait forever.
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

import {readFileSync, readdirSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe, expect, it} from 'vitest'
import {
  LiveModeContext,
  LiveModeOverlay,
  useContent,
  type LiveMode,
  type LoadedContent,
} from '../app/lib/sanity/content'

const loaded: LoadedContent<{title: string}> = {
  initial: {data: {title: 'Published title'}, sourceMap: undefined, perspective: 'published'},
}

function Title() {
  return createElement('h1', null, useContent(loaded).title)
}

describe('live preview', () => {
  it('is absent for visitors: content is the loaded data and there is no overlay', () => {
    expect(renderToStaticMarkup(createElement(Title))).toBe('<h1>Published title</h1>')
    expect(renderToStaticMarkup(createElement(LiveModeOverlay))).toBe('')
  })

  it('takes over in draft mode: content comes from the live hook and the overlay renders', () => {
    const live: LiveMode = {
      useContent: <Result>(content: LoadedContent<Result>) =>
        ({...content.initial.data, title: 'Edited in Studio'}) as Result,
      Overlay: () => createElement('div', {id: 'overlay'}),
      buildDataAttribute: () => 'id=x',
    }
    const html = renderToStaticMarkup(
      createElement(LiveModeContext.Provider, {value: live}, createElement(Title), createElement(LiveModeOverlay)),
    )
    expect(html).toBe('<h1>Edited in Studio</h1><div id="overlay"></div>')
  })
})

/** Value imports in a source file (type-only imports don't reach the browser). */
function valueImports(source: string): string[] {
  return [...source.matchAll(/^import\s+(?!type\s)[\s\S]*?from\s+['"]([^'"]+)['"]/gm)].map((match) => match[1])
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry)
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(path) ? [path] : []
  })
}

describe('what reaches visitors', () => {
  // `npm run check:bundle` checks the built files; this catches the mistake earlier, in the source.
  const files = sourceFiles('app')
  const importersOf = (pattern: RegExp) =>
    files.filter((file) => valueImports(readFileSync(file, 'utf8')).some((specifier) => pattern.test(specifier))).sort()

  it('only the draft-mode code and the server use Sanity’s live loader', () => {
    expect(importersOf(/^@sanity\/react-loader$/)).toEqual([
      'app/components/SanityVisualEditing.tsx',
      'app/lib/sanity/content.server.ts',
      'app/lib/sanity/live.tsx',
    ])
  })

  it('only the draft-mode code and the server create a Sanity client', () => {
    // The project's own client module (app/lib/sanity/client.ts), imported as ./client or ~/lib/sanity/client.
    expect(importersOf(/^(\.\/client|~\/lib\/sanity\/client)$/)).toEqual([
      'app/components/SanityVisualEditing.tsx',
      'app/lib/sanity/content.server.ts',
      'app/routes/api.draft-mode.enable.tsx',
    ])
  })

  it('only the server and the draft-mode code build data-sanity attributes', () => {
    expect(importersOf(/(^|\/)dataAttribute$/)).toEqual(['app/entry.server.tsx', 'app/lib/sanity/live.tsx'])
    expect(importersOf(/^@sanity\/visual-editing/)).toEqual([
      'app/components/SanityVisualEditing.tsx',
      'app/lib/sanity/dataAttribute.ts',
    ])
  })

  it('the draft-mode code is loaded on demand, never imported directly', () => {
    expect(importersOf(/(^|\/)live$/)).toEqual([])
    expect(readFileSync('app/entry.client.tsx', 'utf8')).toMatch(/await import\('\.\/lib\/sanity\/live'\)/)
  })
})

import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import ts from 'typescript'
import {describe, expect, it} from 'vitest'

const MAX_COMMENT_LINES = 2

const tracked = execFileSync('git', ['ls-files'], {encoding: 'utf8'})
  .split('\n')
  .filter((file) => /\.(tsx?|mjs|css|toml)$/.test(file) && file !== 'sanity.types.ts' && !file.startsWith('docs/'))

const isTestCode = (file: string) => file.startsWith('tests/') || file === 'vitest.config.ts'

interface Comment {
  line: number
  text: string
  ownLine: boolean
}

function scriptComments(file: string, text: string): Comment[] {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : file.endsWith('.mjs') ? ts.ScriptKind.JS : ts.ScriptKind.TS
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind)
  const seen = new Map<number, Comment>()
  const add = (ranges: ts.CommentRange[] | undefined) => {
    for (const {pos, end} of ranges ?? []) {
      const start = source.getLineAndCharacterOfPosition(pos)
      const before = text.slice(pos - start.character, pos)
      seen.set(pos, {line: start.line + 1, text: text.slice(pos, end), ownLine: before.trim() === ''})
    }
  }
  const visit = (node: ts.Node) => {
    // JSX text isn't trivia, so scanning it would find "comments" in prose.
    if (node.kind !== ts.SyntaxKind.JsxText) add(ts.getLeadingCommentRanges(text, node.pos))
    add(ts.getTrailingCommentRanges(text, node.end))
    node.getChildren(source).forEach(visit)
  }
  visit(source)
  return [...seen.values()].sort((a, b) => a.line - b.line)
}

function otherComments(file: string, text: string): Comment[] {
  if (file.endsWith('.css')) {
    return [...text.matchAll(/\/\*[\s\S]*?\*\//g)].map((match) => ({
      line: text.slice(0, match.index).split('\n').length,
      text: match[0],
      ownLine: true,
    }))
  }
  return text.split('\n').flatMap((line, index) => {
    const hash = line.indexOf('#')
    return hash >= 0 && !/["']/.test(line.slice(0, hash))
      ? [{line: index + 1, text: line.slice(hash), ownLine: line.slice(0, hash).trim() === ''}]
      : []
  })
}

const commentsIn = (file: string, text: string) =>
  /\.(tsx?|mjs)$/.test(file) ? scriptComments(file, text) : otherComments(file, text)

const contentLines = (comment: string) =>
  comment
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*(\/\*\*?|\*\/|\*|\/\/|#)?/, '')
        .replace(/\*\/\s*$/, '')
        .trim(),
    )
    .filter(Boolean)

/** Runs of whole-line comments on consecutive lines read as one comment. */
function commentBlocks(comments: Comment[]) {
  const blocks: {line: number; lines: number}[] = []
  let last: {line: number; end: number; lines: number} | undefined
  for (const comment of comments) {
    const lines = contentLines(comment.text).length
    const end = comment.line + comment.text.split('\n').length - 1
    if (last && comment.ownLine && comment.line === last.end + 1 && !comment.text.startsWith('/*')) {
      last.lines += lines
      last.end = end
    } else {
      last = {line: comment.line, end, lines}
      blocks.push(last)
    }
  }
  return blocks
}

const withoutComments = (text: string, comments: Comment[]) =>
  comments.reduce((code, comment) => code.replace(comment.text, ''), text)

const files = tracked.map((file) => {
  const text = readFileSync(file, 'utf8')
  return {file, text, comments: commentsIn(file, text)}
})

describe('comments', () => {
  it(`are at most ${MAX_COMMENT_LINES} lines`, () => {
    const long = files.flatMap(({file, comments}) =>
      commentBlocks(comments)
        .filter((block) => block.lines > MAX_COMMENT_LINES)
        .map((block) => `${file}:${block.line} (${block.lines} lines)`),
    )
    expect(long).toEqual([])
  })

  it('in production code don’t mention tests', () => {
    // The build config runs the tests, so it may say so.
    const mentions = files
      .filter(({file}) => !isTestCode(file) && file !== 'netlify.toml')
      .flatMap(({file, comments}) =>
        comments
          .filter((comment) => /\b(tests?|tested|testing|vitest|testid)\b|\.test\.tsx?/i.test(comment.text))
          .map((comment) => `${file}:${comment.line}`),
      )
    expect(mentions).toEqual([])
  })
})

describe('production code', () => {
  it('has no test-only hooks', () => {
    const hooks = files
      .filter(({file}) => !isTestCode(file) && /\.(tsx?|mjs)$/.test(file))
      .filter(({text, comments}) =>
        /data-testid|\btestId\b|\bVITEST\b|__TEST|NODE_ENV[^\n]{0,20}['"]test['"]|from ['"][^'"]*\btests?\//i.test(
          withoutComments(text, comments),
        ),
      )
      .map(({file}) => file)
    expect(hooks).toEqual([])
  })
})

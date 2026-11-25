import {useEffect, useRef, useState, type MouseEvent} from 'react'
import {Link, useLocation, useNavigate} from 'react-router'
import {SearchSnippet} from './SearchSnippet'
import {MAX_QUERY_LENGTH, MIN_QUERY_LENGTH} from '~/lib/search/params'
import {createSearchRequests, type SearchState} from '~/lib/search/requests'

const searchPageHref = (query: string) => `/search?${new URLSearchParams({q: query.trim()})}`

/** A click meant for a new tab or window (Cmd, Ctrl, Shift or Alt held, or not the main button): left to the browser. */
export const isNewTabClick = (event: MouseEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0

/**
 * Site search over the page, opened from the header: results as you type (from /api/search, see
 * app/lib/search/requests.ts), the arrow keys and Enter to choose one, and Enter alone for every result on
 * /search. A native <dialog>, so focus stays inside it, Escape closes it, and focus goes back to the button
 * that opened it.
 */
export function SearchDialog({open, onClose}: {open: boolean; onClose: () => void}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const requestsRef = useRef<ReturnType<typeof createSearchRequests>>(null)
  const navigate = useNavigate()
  const location = useLocation()
  // Whether the press that ended in a click on the backdrop also started there (not a text selection dragged out).
  const pressedOnBackdrop = useRef(false)
  const [slow, setSlow] = useState(false)
  const [query, setQuery] = useState('')
  const [state, setState] = useState<SearchState>({status: 'idle'})
  const [active, setActive] = useState(-1)
  const openRef = useRef(open)
  openRef.current = open

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return
    const requests = createSearchRequests({
      fetch: (...args) => fetch(...args),
      onChange: (next) => {
        setState(next)
        setActive(-1)
      },
    })
    requestsRef.current = requests
    if (!dialog.open) dialog.showModal()
    inputRef.current?.focus()
    return () => {
      requests.dispose()
      requestsRef.current = null
      if (dialog.open) dialog.close()
      // Cleared on the way out, so it opens empty and anything typed the moment it opens is kept.
      setQuery('')
      setState({status: 'idle'})
      setActive(-1)
    }
  }, [open])

  // While newer results load, the last ones stay on screen, so the list doesn't blink as you type.
  const shown = state.status === 'done' ? state.response : state.status === 'loading' ? state.previous : undefined
  const results = shown?.results ?? []
  const total = shown?.total ?? 0
  // What a screen reader hears after each search: the count, not every result.
  const status =
    state.status === 'done'
      ? total === 0
        ? `No results for “${state.query}”.`
        : `${total} ${total === 1 ? 'result' : 'results'}`
      : state.status === 'unavailable'
        ? 'Search isn’t available right now. Try again shortly.'
        : ''
  const searched = query.trim()

  // "Searching…" only when a search is slow and there is nothing on screen yet, so a quick reply never flashes it.
  useEffect(() => {
    setSlow(false)
    if (state.status !== 'loading') return
    const timer = setTimeout(() => setSlow(true), 300)
    return () => clearTimeout(timer)
  }, [state])

  // The highlighted result stays in view as the arrow keys move it.
  useEffect(() => {
    if (active >= 0) document.getElementById(`search-dialog-result-${active}`)?.scrollIntoView({block: 'nearest'})
  }, [active])

  const go = (href: string) => {
    onClose()
    // Choosing the page you are on doesn't add a history entry (Back would seem to do nothing).
    void navigate(href, {replace: href === location.pathname + location.search})
  }
  // A click on a result or "See all": Cmd-click and the like open a new tab and leave search open.
  const followed = (event: MouseEvent) => {
    if (!isNewTabClick(event)) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label="Search the site"
      // Whether it is open is the header's state, never the browser's: Escape asks the header to close it
      // (`cancel` comes before the browser closes it). A `close` event arrives a moment after the dialog
      // closes, so it only counts if the dialog is still closed and still meant to be open (the browser
      // closed it itself), never once it has been opened again.
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (openRef.current && !dialogRef.current?.open) onClose()
      }}
      // A click on the backdrop lands on the <dialog> itself. Only one that started there closes it: selecting the
      // words and letting go outside the box doesn't.
      onPointerDown={(event) => {
        pressedOnBackdrop.current = event.target === dialogRef.current
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && pressedOnBackdrop.current) onClose()
        pressedOnBackdrop.current = false
      }}
      className="mx-auto mt-[10vh] w-[min(42rem,calc(100%-2rem))] max-h-[80vh] overflow-hidden border border-foreground bg-background p-0 text-foreground shadow-[8px_8px_0_0_var(--color-foreground)] backdrop:bg-foreground/40"
    >
      <div className="flex items-center gap-3 border-b border-foreground/15 px-5">
        <MagnifyingGlass className="size-5 shrink-0" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="Search the site"
          aria-label="Search the site"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={results.length > 0}
          aria-controls="search-dialog-results"
          aria-activedescendant={active >= 0 ? `search-dialog-result-${active}` : undefined}
          className="min-w-0 flex-1 bg-transparent py-5 text-xl outline-none"
          onChange={(event) => {
            setQuery(event.target.value)
            // New words: Enter searches for them, not for the result highlighted for the old ones.
            setActive(-1)
            requestsRef.current?.update(event.target.value)
          }}
          onKeyDown={(event) => {
            // Enter that confirms an IME candidate (Japanese, Chinese, Korean) is the input method's, not ours.
            if (event.nativeEvent.isComposing || event.keyCode === 229) return
            if (event.key === 'Escape') {
              // One press closes, whatever the browser would do first with a search box's words.
              event.preventDefault()
              onClose()
            } else if (event.key === 'ArrowDown' && results.length) {
              event.preventDefault()
              setActive((index) => Math.min(results.length - 1, index + 1))
            } else if (event.key === 'ArrowUp' && results.length) {
              event.preventDefault()
              setActive((index) => Math.max(-1, index - 1))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              if (active >= 0 && results[active]) go(results[active].href)
              else if (searched.length >= MIN_QUERY_LENGTH) go(searchPageHref(searched))
            }
          }}
        />
        <button
          type="button"
          onClick={onClose}
          className="text-sm font-semibold uppercase tracking-[0.14em] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-foreground"
        >
          Close
        </button>
      </div>

      <p role="status" className="sr-only">
        {status}
      </p>
      <div className="max-h-[calc(80vh-4.5rem)] overflow-y-auto" aria-busy={state.status === 'loading'}>
        {/* Always there, so the box's aria-controls always names it. */}
        <ul id="search-dialog-results" role="listbox" aria-label="Results" className="divide-y divide-foreground/10">
          {results.map((result, index) => (
            <li
              key={result.id}
              id={`search-dialog-result-${index}`}
              role="option"
              aria-selected={index === active}
              className="aria-selected:bg-surface-strong"
              onPointerMove={() => setActive(index)}
            >
              <Link
                to={result.href}
                tabIndex={-1}
                onClick={followed}
                // Clicking keeps focus in the box, so typing carries on after a Cmd-click.
                onMouseDown={(event) => event.preventDefault()}
                className="block px-5 py-4"
              >
                <span className="block text-xs font-semibold uppercase tracking-[0.18em] text-foreground/60">
                  {result.typeLabel}
                </span>
                <span className="mt-0.5 block text-lg font-bold leading-tight">{result.title}</span>
                <span className="mt-1 line-clamp-2 text-sm text-foreground/80">
                  <SearchSnippet parts={result.snippet} />
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {slow && !results.length ? (
          <p className="px-5 py-6">Searching…</p>
        ) : state.status === 'done' && total === 0 ? (
          <p className="px-5 py-6">No results for “{state.query}”.</p>
        ) : state.status === 'unavailable' ? (
          <p className="px-5 py-6">Search isn’t available right now. Try again shortly.</p>
        ) : null}

        {state.status === 'done' && total > results.length ? (
          <Link
            to={searchPageHref(state.query)}
            onClick={followed}
            className="block border-t border-foreground/15 px-5 py-4 text-sm font-semibold uppercase tracking-[0.14em] hover:bg-surface-strong"
          >
            See all {total} results →
          </Link>
        ) : null}
      </div>
    </dialog>
  )
}

export function MagnifyingGlass({className = ''}: {className?: string}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
      <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="m15.5 15.5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

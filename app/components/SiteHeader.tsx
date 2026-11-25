import {useEffect, useRef, useState} from 'react'
import {Link, useNavigation} from 'react-router'
import type {SITE_SETTINGS_QUERY_RESULT} from '../../sanity.types'
import {SITE_NAME, SITE_SETTINGS_ID, SITE_SETTINGS_TYPE} from '../../sanity/siteConfig'
import {useDataAttribute} from '~/lib/sanity/draftMode'
import {Container} from './Container'
import {isNewTabClick, MagnifyingGlass, SearchDialog} from './SearchDialog'
import {SmartLink} from './SmartLink'

type Site = NonNullable<SITE_SETTINGS_QUERY_RESULT>
type NavItem = NonNullable<Site['headerNav']>[number]

const NAV_LINK =
  'text-sm font-semibold uppercase tracking-[0.14em] underline-offset-[0.4em] decoration-2 hover:underline aria-[current=page]:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground'

function Chevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className="ml-2 size-3 transition-transform group-open:rotate-180">
      <path d="M2 4.25 6 8.25l4-4" fill="none" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  )
}

/** The disclosure triangle browsers draw on a <summary>: not wanted here. */
const SUMMARY = 'cursor-pointer list-none [&::-webkit-details-marker]:hidden'

interface DropdownProps {
  item: NavItem
  open: boolean
  setOpen: (open: boolean) => void
  dataSanity: string | undefined
}

/**
 * A dropdown of links, built on <details>, so it opens and closes before the page's JavaScript has loaded
 * (and without it). Once it has, it also opens on mouse hover and ArrowDown, and closes on Escape, an
 * outside click, and when focus leaves. `name` makes the dropdowns an exclusive group: opening one closes
 * the others.
 */
function NavDropdown({item, open, setOpen, dataSanity}: DropdownProps) {
  const summaryRef = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  // Hovering opens the menu, and the click that usually follows would close it again: that click keeps it open.
  const openedByHover = useRef(false)

  return (
    <li
      className="relative"
      data-sanity={dataSanity}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return
        openedByHover.current = !open
        setOpen(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'mouse') return
        openedByHover.current = false
        setOpen(false)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          setOpen(false)
          summaryRef.current?.focus()
        }
      }}
    >
      <details name="primary-nav" open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="group">
        <summary
          ref={summaryRef}
          className={`${NAV_LINK} ${SUMMARY} inline-flex items-center`}
          onClick={(event) => {
            if (!openedByHover.current) return
            openedByHover.current = false
            event.preventDefault()
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setOpen(true)
              requestAnimationFrame(() => menuRef.current?.querySelector('a')?.focus())
            }
          }}
        >
          {item.label}
          <Chevron />
        </summary>
        {/* The padding bridges the gap to the summary so the pointer can cross it. */}
        <div ref={menuRef} className="absolute left-0 top-full z-50 pt-3">
          <ul className="min-w-56 border border-foreground bg-background p-2 shadow-[6px_6px_0_0_var(--color-foreground)]">
            {item.children?.map((child) => (
              <li key={child._key}>
                <SmartLink
                  nav
                  link={child.link}
                  className={`${NAV_LINK} block px-3 py-3 hover:bg-surface-strong hover:no-underline`}
                >
                  {child.label}
                </SmartLink>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </li>
  )
}

export function SiteHeader({site}: {site: Site | null}) {
  const dataAttribute = useDataAttribute()
  const navigation = useNavigation()
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const searchButtonRef = useRef<HTMLAnchorElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLElement>(null)

  const items = site?.headerNav ?? []
  const settingsAttr = (path: string) => dataAttribute({id: SITE_SETTINGS_ID, type: SITE_SETTINGS_TYPE, path})

  // Close everything when the visitor sets off for another page: as the navigation starts, not when it lands.
  // Closing on arrival would also shut a search opened while the page was still loading (a slow connection, a
  // cold server), losing what had been typed. Back and Forward count too.
  const leavingFor = navigation.state === 'idle' ? null : navigation.location.key
  useEffect(() => {
    if (!leavingFor) return
    setOpenKey(null)
    setMobileOpen(false)
    setSearchOpen(false)
  }, [leavingFor])

  // Click outside closes an open dropdown; Escape closes the mobile menu.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setOpenKey(null)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen((open) => {
          if (open) toggleRef.current?.focus()
          return false
        })
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  // Don't let the page scroll behind the open mobile menu.
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  const cta = site?.headerCta
  const ctaClass =
    'inline-flex items-center rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold uppercase tracking-[0.14em] text-background transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground'

  return (
    <header ref={headerRef} className="sticky top-0 z-40 border-b border-foreground/15 bg-background/90 text-foreground backdrop-blur">
      <Container className="flex h-18 items-center justify-between gap-6">
        <Link
          to="/"
          className="text-xl font-black uppercase tracking-[-0.03em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
          data-sanity={settingsAttr('title')}
        >
          {site?.title ?? SITE_NAME}
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-9">
            {items.map((item) => {
              const attr = settingsAttr(`headerNav[_key=="${item._key}"]`)
              if (item.children?.length) {
                return (
                  <NavDropdown
                    key={item._key}
                    item={item}
                    open={openKey === item._key}
                    setOpen={(open) =>
                      setOpenKey((current) => (open ? item._key : current === item._key ? null : current))
                    }
                    dataSanity={attr}
                  />
                )
              }
              return (
                <li key={item._key} data-sanity={attr}>
                  <SmartLink nav link={item.link} className={NAV_LINK}>
                    {item.label}
                  </SmartLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          {/* A link to the results page until the JavaScript has loaded (or without it); after that, it opens
              the search dialog over the page. */}
          <a
            ref={searchButtonRef}
            href="/search"
            aria-label="Search"
            aria-haspopup="dialog"
            onClick={(event) => {
              // Cmd-click and the like open /search in a new tab, as for any link.
              if (isNewTabClick(event)) return
              event.preventDefault()
              setMobileOpen(false)
              setSearchOpen(true)
            }}
            className="inline-flex size-11 items-center justify-center rounded-full hover:bg-surface-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            <MagnifyingGlass className="size-5" />
          </a>
          <SearchDialog
            open={searchOpen}
            onClose={() => {
              setSearchOpen(false)
              // Once the dialog has closed: focus can't leave a modal dialog while it is open.
              requestAnimationFrame(() => searchButtonRef.current?.focus())
            }}
          />
          {cta ? (
            <SmartLink
              link={cta.link}
              className={`${ctaClass} hidden sm:inline-flex`}
              data-sanity={settingsAttr('headerCta')}
            >
              {cta.label}
            </SmartLink>
          ) : null}
          {/* The mobile menu, on <details> too, so it works before the JavaScript has loaded. Its panel is
              positioned against the header, which is the nearest positioned ancestor. */}
          <details
            open={mobileOpen}
            onToggle={(event) => setMobileOpen(event.currentTarget.open)}
            className="group lg:hidden"
          >
            <summary
              ref={toggleRef}
              className={`${SUMMARY} inline-flex items-center border border-foreground px-4 py-2.5 text-sm font-semibold uppercase tracking-[0.14em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground`}
            >
              <span className="group-open:hidden">Menu</span>
              <span className="hidden group-open:inline">Close</span>
            </summary>
            <div className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-y border-foreground/15 bg-background">
              <Container as="nav" aria-label="Primary" className="py-6">
                <ul className="space-y-1">
                  {items.map((item) => (
                    <li key={item._key} data-sanity={settingsAttr(`headerNav[_key=="${item._key}"]`)}>
                      {item.children?.length ? (
                        <>
                          <p className="pt-4 text-xs font-semibold uppercase tracking-[0.22em] text-foreground/60">
                            {item.label}
                          </p>
                          <ul>
                            {item.children.map((child) => (
                              <li key={child._key}>
                                <SmartLink
                                  nav
                                  link={child.link}
                                  className="block py-2 text-3xl font-bold tracking-[-0.03em] aria-[current=page]:underline"
                                >
                                  {child.label}
                                </SmartLink>
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <SmartLink
                          nav
                          link={item.link}
                          className="block py-2 text-3xl font-bold tracking-[-0.03em] aria-[current=page]:underline"
                        >
                          {item.label}
                        </SmartLink>
                      )}
                    </li>
                  ))}
                </ul>
                {cta ? (
                  <SmartLink link={cta.link} className={`${ctaClass} mt-8`}>
                    {cta.label}
                  </SmartLink>
                ) : null}
              </Container>
            </div>
          </details>
        </div>
      </Container>
    </header>
  )
}

import type {SITE_SETTINGS_QUERY_RESULT} from '../../sanity.types'
import {SITE_SETTINGS_ID, SITE_SETTINGS_TYPE} from '../../sanity/siteConfig'
import {useDataAttribute} from '~/lib/sanity/draftMode'
import {Container} from './Container'
import {SmartLink} from './SmartLink'

type Site = NonNullable<SITE_SETTINGS_QUERY_RESULT>

export function SiteFooter({site}: {site: Site | null}) {
  const dataAttribute = useDataAttribute()
  const attr = (path: string) => dataAttribute({id: SITE_SETTINGS_ID, type: SITE_SETTINGS_TYPE, path})

  const footer = site?.footer
  // UTC on both server and browser, so the two agree even on New Year's Eve.
  const year = new Date().getUTCFullYear()

  return (
    <footer className="bg-surface-strong text-foreground">
      <Container className="pb-10 pt-20 md:pt-32">
        {footer?.ctaLink ? (
          <div className="border-b border-foreground pb-16 md:pb-24">
            {footer.ctaHeading ? (
              <p
                className="mb-6 max-w-4xl text-balance text-[clamp(1.5rem,3.4vw,3rem)] font-semibold leading-[1.05] tracking-[-0.03em]"
                data-sanity={attr('footer.ctaHeading')}
              >
                {footer.ctaHeading}
              </p>
            ) : null}
            <SmartLink
              link={footer.ctaLink.link}
              className="group inline-flex items-baseline gap-[0.15em] text-[clamp(3.5rem,14vw,13rem)] font-black uppercase leading-[0.85] tracking-[-0.05em] underline-offset-[0.08em] decoration-[0.06em] hover:underline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-foreground"
              data-sanity={attr('footer.ctaLink')}
            >
              {footer.ctaLink.label}
              <span aria-hidden="true" className="transition-transform group-hover:translate-x-[0.08em]">
                →
              </span>
            </SmartLink>
          </div>
        ) : null}

        <div className="grid gap-10 py-12 md:grid-cols-[2fr_1fr] md:py-16">
          {footer?.locations?.length ? (
            <div data-sanity={attr('footer.locations')}>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.22em]">Find us</h2>
              <p className="text-xl font-semibold md:text-2xl">
                {footer.locations.map((location, index) => (
                  <span key={index}>
                    {index > 0 ? <span aria-hidden="true"> · </span> : null}
                    {location}
                  </span>
                ))}
              </p>
            </div>
          ) : null}

          {footer?.socialLinks?.length ? (
            <nav aria-label="Social" data-sanity={attr('footer.socialLinks')}>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.22em]">Follow</h2>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xl font-semibold md:text-2xl">
                {footer.socialLinks.map((social) => (
                  <li key={social._key}>
                    <SmartLink href={social.url} blank className="underline-offset-4 decoration-2 hover:underline">
                      {social.label}
                    </SmartLink>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-foreground pt-6 text-sm">
          <p data-sanity={attr('footer.copyright')}>
            © {year} {footer?.copyright ?? site?.title}
          </p>
          {footer?.privacyHref ? (
            <SmartLink
              href={footer.privacyHref}
              className="underline underline-offset-4 decoration-2 hover:decoration-foreground/60"
              data-sanity={attr('footer.privacyPage')}
            >
              Privacy policy
            </SmartLink>
          ) : null}
        </div>
      </Container>
    </footer>
  )
}

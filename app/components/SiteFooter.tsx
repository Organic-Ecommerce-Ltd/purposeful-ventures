import type {SITE_SETTINGS_QUERY_RESULT} from '../../sanity.types'
import {SITE_SETTINGS_ID, SITE_SETTINGS_TYPE} from '../../sanity/siteConfig'
import {useDataAttribute} from '~/lib/sanity/draftMode'
import {Container} from './Container'
import {SmartLink} from './SmartLink'

type Site = NonNullable<SITE_SETTINGS_QUERY_RESULT>

const LINK =
  'underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current'

/**
 * The footer, from Site settings: an optional closing call to action, social links, the copyright line and the
 * privacy page. Plain on purpose: the starter's neutral styling, until the footer is designed.
 */
export function SiteFooter({site}: {site: Site | null}) {
  const dataAttribute = useDataAttribute()
  const attr = (path: string) => dataAttribute({id: SITE_SETTINGS_ID, type: SITE_SETTINGS_TYPE, path})

  const footer = site?.footer
  // UTC on both server and browser, so the two agree even on New Year's Eve.
  const year = new Date().getUTCFullYear()

  return (
    <footer className="border-t border-line bg-surface text-foreground">
      <Container className="py-12 md:py-16">
        {footer?.ctaLink ? (
          <div className="mb-12 border-b border-line pb-12">
            {footer.ctaHeading ? (
              <p className="type-h2" data-sanity={attr('footer.ctaHeading')}>
                {footer.ctaHeading}
              </p>
            ) : null}
            <SmartLink
              link={footer.ctaLink.link}
              className={`mt-4 inline-block font-semibold underline ${LINK}`}
              data-sanity={attr('footer.ctaLink')}
            >
              {footer.ctaLink.label} <span aria-hidden="true">→</span>
            </SmartLink>
          </div>
        ) : null}

        {footer?.socialLinks?.length ? (
          <nav aria-label="Social" data-sanity={attr('footer.socialLinks')} className="mb-12">
            <h2 className="mb-3 type-eyebrow">Follow</h2>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 font-semibold">
              {footer.socialLinks.map((social) => (
                <li key={social._key}>
                  <SmartLink href={social.url} blank className={LINK}>
                    {social.label}
                  </SmartLink>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 type-small text-muted">
          <p data-sanity={attr('footer.copyright')}>
            © {year} {footer?.copyright ?? site?.title}
          </p>
          {footer?.privacyHref ? (
            <SmartLink
              href={footer.privacyHref}
              className={`underline ${LINK}`}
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

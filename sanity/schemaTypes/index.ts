import type {SchemaTypeDefinition} from 'sanity'
import {blockTypes} from './blocks'
import {announcement} from './documents/announcement'
import {caseStudy} from './documents/caseStudy'
import {globalBlock} from './documents/globalBlock'
import {organisation} from './documents/organisation'
import {person} from './documents/person'
import {report} from './documents/report'
import {tag} from './documents/tag'
import {testimonial} from './documents/testimonial'
import {page} from './documents/page'
import {post} from './documents/post'
import {redirect} from './documents/redirect'
import {siteSettings} from './documents/siteSettings'
import {imageDisplay} from './objects/imageDisplay'
import {imageWithAlt} from './objects/imageWithAlt'
import {link, linkWithLabel} from './objects/link'
import {navItem} from './objects/navItem'
import {button, buttonGroup} from './objects/richTextObjects'
import {card, cards} from './objects/cards'
import {embedSource} from './objects/embedSource'
import {media} from './objects/media'
import {responsiveImage} from './objects/responsiveImage'
import {responsiveVideo} from './objects/responsiveVideo'
import {quote} from './objects/quote'
import {sectionSettings} from './objects/sectionSettings'
import {stat} from './objects/stat'
import {seo} from './objects/seo'
import {socialLink} from './objects/socialLink'
import {pageBuilder} from './pageBuilder'
import {richText} from './richText'

export const schemaTypes: SchemaTypeDefinition[] = [
  // documents
  siteSettings,
  page,
  post,
  redirect,
  globalBlock,
  caseStudy,
  announcement,
  report,
  organisation,
  person,
  testimonial,
  tag,
  // page builder
  pageBuilder,
  ...blockTypes,
  // shared types
  richText,
  seo,
  imageWithAlt,
  responsiveImage,
  responsiveVideo,
  imageDisplay,
  media,
  quote,
  stat,
  button,
  buttonGroup,
  embedSource,
  card,
  cards,
  sectionSettings,
  link,
  linkWithLabel,
  navItem,
  socialLink,
]

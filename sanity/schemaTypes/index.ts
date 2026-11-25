import type {SchemaTypeDefinition} from 'sanity'
import {blockTypes} from './blocks'
import {globalBlock} from './documents/globalBlock'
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
  // page builder
  pageBuilder,
  ...blockTypes,
  // shared types
  richText,
  seo,
  imageWithAlt,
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

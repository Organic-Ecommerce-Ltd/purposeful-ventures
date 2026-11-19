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
import {button, buttonGroup, callout, divider, pullQuote, video} from './objects/richTextObjects'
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
  callout,
  button,
  buttonGroup,
  video,
  pullQuote,
  divider,
  link,
  linkWithLabel,
  navItem,
  socialLink,
]

import {describe, expect, it} from 'vitest'
import {migrateLinks} from '../migrations/unify-links/transform'

const ref = (id: string) => ({_type: 'reference', _ref: id})

describe('the unify-links migration', () => {
  it('turns a link to a page into a link to a page or post', () => {
    expect(migrateLinks({_type: 'link', linkType: 'page', page: ref('page-contact')})).toEqual({
      _type: 'link',
      linkType: 'internal',
      internal: ref('page-contact'),
    })
    expect(migrateLinks({_type: 'link', linkType: 'url', url: '/blog'})).toEqual({
      _type: 'link',
      linkType: 'url',
      url: '/blog',
    })
  })

  it('turns both old rich text annotations into the one link, keeping their keys', () => {
    const block = {
      _type: 'block',
      _key: 'b',
      markDefs: [
        {_key: 'a', _type: 'link', href: 'https://example.com', blank: true, style: 'text'},
        {_key: 'b', _type: 'internalLink', reference: ref('post-x'), style: 'arrow'},
        {_key: 'c', _type: 'internalLink', reference: ref('page-y'), style: 'button'},
        {_key: 'd', _type: 'color', text: 'blue'},
      ],
      children: [],
    }
    expect(migrateLinks(block).markDefs).toEqual([
      {_key: 'a', _type: 'link', linkType: 'url', url: 'https://example.com', newTab: true, style: 'underline'},
      {_key: 'b', _type: 'link', linkType: 'internal', internal: ref('post-x'), style: 'bold'},
      {_key: 'c', _type: 'link', linkType: 'internal', internal: ref('page-y'), style: 'bold'},
      {_key: 'd', _type: 'color', text: 'blue'},
    ])
  })

  it('groups neighbouring buttons, and moves "new tab" into the link', () => {
    const button = (key: string, newTab = false) => ({
      _type: 'button',
      _key: key,
      label: key,
      style: 'primary',
      newTab,
      link: {_type: 'link', linkType: 'url', url: 'https://example.com'},
    })
    const migrated = migrateLinks([
      {_type: 'block', _key: 'p'},
      button('one', true),
      button('two'),
      {_type: 'divider', _key: 'd'},
      button('three'),
    ])
    expect(migrated.map((node) => node._type)).toEqual(['block', 'buttonGroup', 'divider', 'buttonGroup'])
    const [, group] = migrated as Array<{buttons?: Array<Record<string, unknown>>}>
    expect(group.buttons?.map((b) => b._key)).toEqual(['one', 'two'])
    expect(group.buttons?.[0]).not.toHaveProperty('newTab')
    expect(group.buttons?.[0].link).toEqual({_type: 'link', linkType: 'url', url: 'https://example.com', newTab: true})
  })

  it('changes nothing the second time', () => {
    const document = {
      _id: 'page-x',
      _type: 'page',
      nav: {_type: 'link', linkType: 'page', page: ref('page-y')},
      content: [
        {
          _type: 'block',
          _key: 'b',
          markDefs: [{_key: 'i', _type: 'internalLink', reference: ref('page-z')}],
          children: [],
        },
        {
          _type: 'button',
          _key: 'u',
          label: 'Go',
          link: {_type: 'link', linkType: 'page', page: ref('page-y')},
          newTab: false,
        },
      ],
    }
    const once = migrateLinks(document)
    expect(migrateLinks(once)).toEqual(once)
    expect(JSON.stringify(once)).not.toMatch(/internalLink|"page":|"newTab":false|"href"/)
  })
})

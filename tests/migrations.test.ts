import {describe, expect, it} from 'vitest'
import {migrateLinks} from '../migrations/unify-links/transform'
import {migrate} from '../migrations/wireframe-vocabulary/transform'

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

describe('the wireframe-vocabulary migration', () => {
  const span = (text: string, marks: string[] = []) => ({_type: 'span', _key: `s-${text}`, text, marks})

  it('turns images, videos and pull quotes into media and quotes, keeping their keys', () => {
    const asset = {_type: 'reference', _ref: 'image-a-10x10-jpg'}
    expect(
      migrate([
        {_type: 'block', _key: 'b', style: 'normal', markDefs: [], children: [span('x')]},
        {_type: 'imageWithAlt', _key: 'i', asset, alt: 'Alt', caption: 'Cap'},
        {_type: 'video', _key: 'v', url: 'https://youtu.be/x', title: 'T', caption: 'C', aspect: '4:3'},
        {_type: 'pullQuote', _key: 'q', quote: 'Q', attribution: 'A', role: 'R'},
      ]),
    ).toEqual([
      {_type: 'block', _key: 'b', style: 'normal', markDefs: [], children: [span('x')]},
      {_type: 'media', _key: 'i', kind: 'image', image: {_type: 'imageWithAlt', asset, alt: 'Alt'}, caption: 'Cap'},
      {_type: 'media', _key: 'v', kind: 'embed', url: 'https://youtu.be/x', title: 'T', caption: 'C'},
      {_type: 'quote', _key: 'q', quote: 'Q', name: 'A', role: 'R'},
    ])
  })

  it('keeps a callout’s words, drops dividers, and moves styles and marks that are gone', () => {
    const out = migrate([
      {
        _type: 'callout',
        _key: 'c',
        title: 'Heads up',
        body: [{_type: 'block', _key: 'cb', style: 'normal', markDefs: [], children: [span('inside')]}],
      },
      {_type: 'divider', _key: 'd', style: 'dots'},
      {
        _type: 'block',
        _key: 'b',
        style: 'blockquote',
        listItem: 'check',
        markDefs: [
          {_key: 'l', _type: 'link', linkType: 'url', url: '/x', style: 'bold'},
          {_key: 'k', _type: 'color', text: 'blue'},
        ],
        children: [span('a', ['strong', 'serif', 'l', 'k', 'code'])],
      },
    ]) as Array<Record<string, unknown>>
    expect(out.map((item) => item._type)).toEqual(['block', 'block', 'block'])
    expect(out[0]).toMatchObject({style: 'normal', children: [{text: 'Heads up', marks: ['strong']}]})
    expect(out[1]).toMatchObject({_key: 'cb', children: [{text: 'inside'}]})
    expect(out[2]).toMatchObject({
      style: 'normal',
      listItem: 'bullet',
      markDefs: [{_key: 'l', _type: 'link', linkType: 'url', url: '/x'}],
      children: [{text: 'a', marks: ['strong', 'l']}],
    })
  })

  it('makes outline buttons secondary, wherever they are', () => {
    expect(migrate({block: [{_type: 'button', label: 'x', style: 'outline'}]})).toEqual({
      block: [{_type: 'button', label: 'x', style: 'secondary'}],
    })
  })

  it('changes nothing the second time', () => {
    const doc = {
      _id: 'p',
      _type: 'page',
      pageBuilder: [
        {
          _type: 'textBlock',
          _key: 't',
          content: [
            {_type: 'imageWithAlt', _key: 'i', alt: 'A'},
            {_type: 'callout', _key: 'c', title: 'T', body: []},
            {_type: 'block', _key: 'b', style: 'blockquote', markDefs: [], children: [span('x', ['hl'])]},
          ],
        },
      ],
    }
    const once = migrate(doc)
    expect(migrate(once)).toEqual(once)
  })
})

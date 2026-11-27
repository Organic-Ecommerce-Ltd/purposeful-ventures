import {describe, expect, it} from 'vitest'
import {migrateDocument as moveToResponsiveMedia} from '../migrations/responsive-media/transform'

const ref = (id: string) => ({_type: 'reference', _ref: id})

describe('the responsive-media migration', () => {
  const asset = ref('image-a-800x600-jpg')
  const asset2 = ref('image-b-600x800-jpg')
  const fileAsset = ref(`file-${'a'.repeat(40)}-mp4`)
  const H = {_type: 'sanity.imageHotspot', x: 0.5, y: 0.4, width: 0.3, height: 0.3}
  const H2 = {_type: 'sanity.imageHotspot', x: 0.6, y: 0.5, width: 0.2, height: 0.2}
  const C = {_type: 'sanity.imageCrop', top: 0, bottom: 0.1, left: 0, right: 0}
  const oldImage = (alt = 'Alt') => ({_type: 'imageWithAlt', asset, alt})
  const newImage = (alt = 'Alt') => ({
    _type: 'responsiveImage',
    desktopImage: {_type: 'image', asset, alt},
    fitImage: true,
    lazyLoad: true,
  })

  it('moves an image, its phone version, caption and fit into a responsive image', () => {
    const {doc} = moveToResponsiveMedia({
      _id: 'p',
      _type: 'caseStudy',
      media: {
        _type: 'media',
        kind: 'image',
        caption: 'Cap',
        display: {_type: 'imageDisplay', aspectRatio: '1:1', fit: 'contain'},
        image: {
          _type: 'imageWithAlt',
          asset,
          alt: 'Alt',
          hotspot: H,
          crop: C,
          mobile: {_type: 'image', asset: asset2, hotspot: H2},
        },
      },
    })
    expect(doc.media).toEqual({
      _type: 'media',
      kind: 'image',
      image: {
        _type: 'responsiveImage',
        desktopImage: {_type: 'image', asset, alt: 'Alt', hotspot: H, crop: C},
        mobileImage: {_type: 'image', asset: asset2, hotspot: H2},
        caption: 'Cap',
        fitImage: false,
        lazyLoad: true,
      },
    })
  })

  it('turns a looping video into a video with its image as the overlay, and reports what it drops', () => {
    const {doc, notes} = moveToResponsiveMedia({
      _id: 'a',
      _type: 'announcement',
      media: {
        _type: 'media',
        kind: 'loop',
        video: {_type: 'file', asset: fileAsset},
        image: oldImage(),
        caption: 'C',
        title: 'T',
      },
    })
    expect(doc.media).toEqual({
      _type: 'media',
      kind: 'video',
      video: {_type: 'responsiveVideo', desktopVideo: {_type: 'file', asset: fileAsset}, overlayImage: newImage()},
    })
    expect(notes.join('\n')).toMatch(/caption/)
    expect(notes.join('\n')).toMatch(/title/)
  })

  it('keeps a YouTube or Vimeo video in rich text as an embed', () => {
    const {doc} = moveToResponsiveMedia({
      _id: 'post-1',
      _type: 'post',
      body: [
        {_type: 'media', _key: 'v', kind: 'embed', url: 'https://youtu.be/x', title: 'T', caption: 'C'},
        {_type: 'media', _key: 'w', kind: 'embed', url: 'https://vimeo.com/1'},
      ],
    })
    expect(doc.body).toEqual([
      {_type: 'embedSource', _key: 'v', provider: 'video', url: 'https://youtu.be/x', title: 'T'},
      {_type: 'embedSource', _key: 'w', provider: 'video', url: 'https://vimeo.com/1', title: 'Video'},
    ])
  })

  it('removes a YouTube or Vimeo video from a block’s media field, never showing the image left behind, and reports it', () => {
    const {doc, notes} = moveToResponsiveMedia({
      _id: 'page-home',
      _type: 'page',
      pageBuilder: [
        {
          _type: 'textMedia',
          _key: 'tm1',
          media: {_type: 'media', kind: 'embed', url: 'https://youtu.be/x', image: oldImage('Left behind')},
        },
      ],
    })
    expect(doc.pageBuilder).toEqual([{_type: 'textMedia', _key: 'tm1'}])
    expect(notes.join('\n')).toMatch(/tm1/)
  })

  it('moves post images, photos, logos and share images', () => {
    expect(moveToResponsiveMedia({_id: 'p', _type: 'post', mainImage: oldImage()}).doc.mainImage).toEqual(newImage())
    expect(moveToResponsiveMedia({_id: 'p', _type: 'person', photo: oldImage()}).doc.photo).toEqual(newImage())
    expect(moveToResponsiveMedia({_id: 'o', _type: 'organisation', logo: oldImage()}).doc.logo).toEqual(newImage())
    expect(moveToResponsiveMedia({_id: 'p', _type: 'page', seo: {title: 'T', image: oldImage()}}).doc.seo).toEqual({
      title: 'T',
      image: newImage(),
    })
  })

  it('changes nothing the second time', () => {
    const original = {
      _id: 'p',
      _type: 'post',
      mainImage: oldImage(),
      body: [
        {_type: 'media', _key: 'i', kind: 'image', image: oldImage()},
        {_type: 'media', _key: 'v', kind: 'embed', url: 'https://youtu.be/x'},
      ],
      media: {_type: 'media', kind: 'loop', video: {_type: 'file', asset: fileAsset}, image: oldImage()},
    }
    const once = moveToResponsiveMedia(original)
    const twice = moveToResponsiveMedia(once.doc)
    expect(twice.doc).toEqual(once.doc)
    expect(twice.notes).toEqual([])
  })
})

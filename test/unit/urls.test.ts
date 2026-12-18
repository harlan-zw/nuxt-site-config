import { describe, expect, it } from 'vitest'
import { fixSlashes, isPathFile, resolveSitePath } from '../../packages/site-config/src/urls'

const defaults = {
  siteUrl: 'https://example.com',
  base: '/',
  trailingSlash: false,
}
describe('urls', () => {
  it('basic', () => {
    const url = resolveSitePath('/blog', {
      ...defaults,
    })
    expect(url).toMatchInlineSnapshot('"/blog"')
  })

  it('absolute', () => {
    const url = resolveSitePath('/blog', {
      ...defaults,
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"https://example.com/blog"')
  })

  it('base', () => {
    const url = resolveSitePath('/blog', {
      ...defaults,
      base: '/base',
      withBase: true,
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"https://example.com/base/blog"')
  })

  it('trailing slash', () => {
    const url = resolveSitePath('/blog/', {
      ...defaults,
    })
    expect(url).toMatchInlineSnapshot('"/blog"')
  })

  it('absolute paths - relative', () => {
    const url = resolveSitePath('http://localhost:3000/blog/', {
      ...defaults,
    })
    expect(url).toMatchInlineSnapshot('"/blog"')
  })

  it('root path', () => {
    const url = resolveSitePath('http://localhost:3000', {
      ...defaults,
    })
    expect(url).toMatchInlineSnapshot('"/"')
  })

  // do some absolutes
  it('absolute paths - absolute', () => {
    const url = resolveSitePath('http://localhost:3000/blog/', {
      ...defaults,
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"https://example.com/blog"')
  })

  it('absolute slashes', () => {
    const url = fixSlashes(false, 'https://example.com/blog/')
    expect(url).toMatchInlineSnapshot('"https://example.com/blog"')
  })

  it('base ', () => {
    const url = resolveSitePath('http://localhost:3000/base/blog/', {
      ...defaults,
      base: 'base',
      absolute: false,
      withBase: false,
    })
    expect(url).toMatchInlineSnapshot('"/blog"')
  })

  it('home slash url absolute', () => {
    const url = resolveSitePath('/', {
      ...defaults,
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"https://example.com/"')
  })

  it('home slash url relative', () => {
    const url = resolveSitePath('/', {
      ...defaults,
    })
    expect(url).toMatchInlineSnapshot('"/"')
  })

  it('base x2', () => {
    let url = resolveSitePath('/blog', {
      siteUrl: 'http://localhost:3000/',
      trailingSlash: false,
      withBase: true,
      base: '/base',
      absolute: true,
    })
    url = resolveSitePath(url, {
      siteUrl: 'http://localhost:3000/',
      trailingSlash: false,
      withBase: true,
      base: '/base',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/base/blog"')
  })

  it('queries - no slash', () => {
    const rel = fixSlashes(false, '/blog/?foo=bar')
    expect(rel).toMatchInlineSnapshot('"/blog?foo=bar"')
    const abs = fixSlashes(false, 'http://localhost:3000/base/blog/?foo=bar')
    expect(abs).toMatchInlineSnapshot('"http://localhost:3000/base/blog?foo=bar"')
    const url = resolveSitePath('/blog/?foo=bar', {
      siteUrl: 'http://localhost:3000/',
      trailingSlash: false,
      withBase: true,
      base: '/base',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/base/blog?foo=bar"')
  })

  it('queries - slash', () => {
    const rel = fixSlashes(true, '/blog/?foo=bar')
    expect(rel).toMatchInlineSnapshot('"/blog/?foo=bar"')
    const abs = fixSlashes(true, 'http://localhost:3000/base/blog/?foo=bar')
    expect(abs).toMatchInlineSnapshot('"http://localhost:3000/base/blog/?foo=bar"')
    const url = resolveSitePath('/blog/?foo=bar', {
      siteUrl: 'http://localhost:3000/',
      trailingSlash: true,
      withBase: true,
      base: '/base',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/base/blog/?foo=bar"')
  })

  it('hash - no slash', () => {
    const rel = fixSlashes(false, '/blog/#foo')
    expect(rel).toMatchInlineSnapshot('"/blog#foo"')
    const abs = fixSlashes(false, 'http://localhost:3000/base/blog/#foo')
    expect(abs).toMatchInlineSnapshot('"http://localhost:3000/base/blog#foo"')
    const url = resolveSitePath('/blog/#foo', {
      siteUrl: 'http://localhost:3000/',
      trailingSlash: false,
      withBase: true,
      base: '/base',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/base/blog#foo"')
  })

  it('hash - slash', () => {
    const rel = fixSlashes(true, '/blog#foo')
    expect(rel).toMatchInlineSnapshot('"/blog/#foo"')
    const rel2 = fixSlashes(true, '/blog/#foo')
    expect(rel2).toMatchInlineSnapshot('"/blog/#foo"')
    const abs = fixSlashes(true, 'http://localhost:3000/base/blog?foo=bar#foo')
    expect(abs).toMatchInlineSnapshot('"http://localhost:3000/base/blog/?foo=bar#foo"')
    const url = resolveSitePath('/blog#foo', {
      siteUrl: 'http://localhost:3000/',
      trailingSlash: true,
      withBase: true,
      base: '/base',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/base/blog/#foo"')
  })

  it('base - home slash', () => {
    const url = resolveSitePath('/', {
      siteUrl: 'http://localhost:3000/',
      trailingSlash: false,
      withBase: true,
      base: '/base/',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/base"')
  })
  it('base - remove base slash home slash', () => {
    const url = resolveSitePath('/base/', {
      siteUrl: 'http://localhost:3000',
      trailingSlash: false,
      withBase: false,
      base: '/base',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/"')
  })
  it('root slash', () => {
    const url = resolveSitePath('/', {
      siteUrl: 'http://localhost:3000',
      trailingSlash: false,
      withBase: false,
      base: '',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/"')
  })
  it('base url root slash', () => {
    const url = resolveSitePath('/', {
      siteUrl: 'http://localhost:3000',
      trailingSlash: true,
      withBase: true,
      base: '/subdir/',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/subdir/"')

    const url2 = fixSlashes(true, url)
    expect(url2).toMatchInlineSnapshot('"http://localhost:3000/subdir/"')
  })
  it('base url root slash with base', () => {
    const url = resolveSitePath('/subdir/', {
      siteUrl: 'http://localhost:3000',
      trailingSlash: true,
      withBase: true,
      base: '/subdir/',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot('"http://localhost:3000/subdir/"')
  })
  it('base url empty', () => {
    const url = resolveSitePath('/subdir', {
      siteUrl: 'http://localhost:3000',
      trailingSlash: true,
      withBase: true,
      base: '/subdir/',
      absolute: true,
    })
    expect(url).toMatchInlineSnapshot(`"http://localhost:3000/subdir/subdir/"`)

    const url2 = fixSlashes(true, url)
    expect(url2).toMatchInlineSnapshot(`"http://localhost:3000/subdir/subdir/"`)
  })
  it('base - weird issue', () => {
    const url = resolveSitePath('/base/__og-image__/image/og.png', {
      siteUrl: 'http://localhost:3000',
      withBase: true,
      base: '/base',
      absolute: true,
    })
    const url2 = resolveSitePath(url, {
      siteUrl: 'http://localhost:3000/base',
      withBase: true,
      base: '/base',
      absolute: true,
      trailingSlash: true,
    })
    expect(url2).toMatchInlineSnapshot(`"http://localhost:3000/base/__og-image__/image/og.png"`)
  })
})

describe('file paths', () => {
  it.each(['stl', 'obj', 'step', '3mf', 'kml', 'kmz', 'geojson', 'heic', 'fits'])('keeps .%s downloads free of trailing slashes by default', (extension) => {
    const link = `/downloads/asset.${extension}?download=1#file`
    expect(resolveSitePath(link, {
      ...defaults,
      trailingSlash: true,
    })).toBe(link)
  })

  it.each([
    ['/downloads/asset.MRC', '/downloads/asset.MRC'],
    ['/downloads/asset.pdf', '/downloads/asset.pdf'],
    ['/blog/example.com', '/blog/example.com/'],
    ['/blog/asset.stl/notes', '/blog/asset.stl/notes/'],
    ['/blog/asset.mrc/notes', '/blog/asset.mrc/notes/'],
  ])('applies the file extension policy to %s', (link, expected) => {
    expect(fixSlashes(true, link, ['.MrC'])).toBe(expected)
  })

  it.each([
    '/images/IMG_1234.JPG',
    '/files/Report.PDF',
    '/assets/Logo.Svg',
  ])('matches built-in extensions regardless of case for %s', (link) => {
    expect(isPathFile(link)).toBeTruthy()
    expect(fixSlashes(true, link)).toBe(link)
  })

  it('applies the trailing slash rule to unconfigured extensions', () => {
    expect(fixSlashes(true, '/downloads/asset.mrc')).toBe('/downloads/asset.mrc/')
  })

  it('normal', () => {
    expect(isPathFile('/blog/master')).toBeFalsy()
  })
  it('domain path', () => {
    expect(isPathFile('/blog/master-example.com-quickly')).toBeFalsy()
  })
  it('file path', () => {
    expect(isPathFile('/blog/master-example.com-quickly/foo.pdf')).toBeTruthy()
  })
})

describe('absolute inputs', () => {
  it('keeps the query and hash of an absolute url', () => {
    expect(resolveSitePath('https://example.com/about?x=1#y', { ...defaults, absolute: true }))
      .toBe(resolveSitePath('/about?x=1#y', { ...defaults, absolute: true }))
    expect(resolveSitePath('https://example.com/about?x=1#y', { ...defaults, absolute: true }))
      .toBe('https://example.com/about?x=1#y')
  })

  it('keeps the query of an absolute url when it resolves to a relative path', () => {
    expect(resolveSitePath('http://localhost:3000/blog/?page=2', defaults)).toBe('/blog?page=2')
  })
})

describe('base path boundary', () => {
  it('keeps a sibling path that shares the base prefix', () => {
    expect(resolveSitePath('/docsearch', { ...defaults, base: '/docs', withBase: true, absolute: true }))
      .toBe('https://example.com/docs/docsearch')
    expect(resolveSitePath('/docsearch', { ...defaults, base: '/docs', absolute: true }))
      .toBe('https://example.com/docsearch')
  })

  it('strips a slashless base at a segment boundary', () => {
    expect(resolveSitePath('/docs/guide', { ...defaults, base: '/docs', withBase: true, absolute: true }))
      .toBe('https://example.com/docs/guide')
    expect(resolveSitePath('/docs/guide', { ...defaults, base: '/docs', absolute: true }))
      .toBe('https://example.com/guide')
  })
})

describe('fixSlashes with protocol-relative urls', () => {
  it('keeps the host, query and hash when adding or removing a trailing slash', () => {
    const url = '//cdn.example.com/guide?q=1#top'
    const withSlash = '//cdn.example.com/guide/?q=1#top'
    expect(fixSlashes(true, url)).toBe(withSlash)
    expect(fixSlashes(false, withSlash)).toBe(url)
  })

  it('leaves file urls unchanged', () => {
    const url = '//cdn.example.com/logo.svg?v=1#icon'
    expect(fixSlashes(true, url)).toBe(url)
  })
})

describe('fixSlashes with non hierarchical urls', () => {
  it.each([
    'mailto:a@b.com',
    'tel:+123',
    'javascript:void(0)',
    'sms:+123?body=hi',
  ])('returns %s unchanged', (link) => {
    expect(fixSlashes(true, link)).toBe(link)
    expect(fixSlashes(false, link)).toBe(link)
  })

  it('still fixes hierarchical urls', () => {
    expect(fixSlashes(true, 'https://example.com/about?x=1#y')).toBe('https://example.com/about/?x=1#y')
    expect(fixSlashes(false, 'ftp://example.com/files/')).toBe('ftp://example.com/files')
  })
})

describe('resolveSitePath with non hierarchical urls', () => {
  it.each([
    'mailto:a@b.com',
    'tel:+123',
    'javascript:void(0)',
    'sms:+123?body=hi',
  ])('returns %s unchanged', (link) => {
    expect(resolveSitePath(link, defaults)).toBe(link)
    expect(resolveSitePath(link, { ...defaults, trailingSlash: true, absolute: true })).toBe(link)
    expect(resolveSitePath(link, { ...defaults, base: '/docs/', absolute: true, withBase: true })).toBe(link)
  })
})

describe('base stripping keeps a path', () => {
  it('returns a root relative path for a base prefixed path', () => {
    expect(resolveSitePath('/docs/guide', { ...defaults, base: '/docs/' })).toBe('/guide')
    expect(resolveSitePath('/docs/guide', { ...defaults, base: '/docs' })).toBe('/guide')
  })

  it.each([
    [{ base: '/docs/' }, '/javascript:alert(1)'],
    [{ base: '/docs/', absolute: true }, 'https://example.com/javascript:alert(1)'],
    [{ base: '/docs/', absolute: true, withBase: true }, 'https://example.com/docs/javascript:alert(1)'],
  ])('resolves a route that looks like a scheme as a path with %j', (options, expected) => {
    expect(resolveSitePath('/docs/javascript:alert(1)', { ...defaults, ...options })).toBe(expected)
  })
})

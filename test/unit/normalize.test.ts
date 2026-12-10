import { describe, expect, it } from 'vitest'
import { createSiteConfigStack, envSiteConfig } from '../../packages/site-config/src'

function resolve(...entries: Record<string, any>[]) {
  const stack = createSiteConfigStack()
  for (const entry of entries)
    stack.push(entry)
  return stack.get()
}

describe('resolved booleans', () => {
  it('reads NUXT_SITE_TRAILING_SLASH=false as false', () => {
    expect(resolve(envSiteConfig({ NUXT_SITE_TRAILING_SLASH: 'false' })).trailingSlash).toBe(false)
  })

  it('reads NUXT_SITE_TRAILING_SLASH=true as true', () => {
    expect(resolve(envSiteConfig({ NUXT_SITE_TRAILING_SLASH: 'true' })).trailingSlash).toBe(true)
  })

  it('reads NUXT_SITE_INDEXABLE=false as false in production', () => {
    expect(resolve({ env: 'production' }, envSiteConfig({ NUXT_SITE_INDEXABLE: 'false' })).indexable).toBe(false)
  })

  it.each(['0', 'no', 'off', 'FALSE', 'False', 0, false])('reads NUXT_SITE_INDEXABLE=%j as false in production', (value) => {
    expect(resolve({ env: 'production' }, envSiteConfig({ NUXT_SITE_INDEXABLE: value })).indexable).toBe(false)
  })

  it.each(['1', 'yes', 'on', 'TRUE', 'True', 1, true])('reads NUXT_SITE_INDEXABLE=%j as true in staging', (value) => {
    expect(resolve({ env: 'staging' }, envSiteConfig({ NUXT_SITE_INDEXABLE: value })).indexable).toBe(true)
  })

  it.each(['0', 'no', 'off', 'FALSE', 'False', 0, false])('reads NUXT_SITE_TRAILING_SLASH=%j as false', (value) => {
    expect(resolve({ trailingSlash: true }, envSiteConfig({ NUXT_SITE_TRAILING_SLASH: value })).trailingSlash).toBe(false)
  })

  it.each(['1', 'yes', 'on', 'TRUE', 'True', 1, true])('reads NUXT_SITE_TRAILING_SLASH=%j as true', (value) => {
    expect(resolve(envSiteConfig({ NUXT_SITE_TRAILING_SLASH: value })).trailingSlash).toBe(true)
  })

  it('defaults indexable to true when env is production', () => {
    expect(resolve({ env: 'production' }).indexable).toBe(true)
  })

  it('defaults indexable to false when env is not production', () => {
    expect(resolve({ env: 'staging' }).indexable).toBe(false)
  })

  it('keeps an explicit indexable over the env default', () => {
    expect(resolve({ env: 'staging', indexable: true }).indexable).toBe(true)
  })
})

describe('resolved key order', () => {
  it('orders keys by code unit, whatever order they were pushed in', () => {
    const keys = Object.keys(resolve({ url: 'https://example.com', name: 'Site', Zeta: 1, alpha: 2 }))
    expect(keys).toEqual([...keys].sort())
    expect(keys.indexOf('Zeta')).toBeLessThan(keys.indexOf('alpha'))
  })
})

describe('resolved url', () => {
  it('upgrades a protocol relative url to https', () => {
    expect(resolve({ url: '//example.com' }).url).toBe('https://example.com')
  })

  it('upgrades a url without a scheme to https', () => {
    expect(resolve({ url: 'example.com' }).url).toBe('https://example.com')
  })

  it('keeps an explicit http url', () => {
    expect(resolve({ url: 'http://example.com' }).url).toBe('http://example.com')
  })
})

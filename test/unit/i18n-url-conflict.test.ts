import { describe, expect, it } from 'vitest'
import { findI18nUrlConflict } from '../../packages/module/src/i18n-url'
import { createSiteConfigStack, SiteConfigPriority } from '../../packages/site-config/src'

function createStack(siteUrl: string | undefined, baseUrl: string, extra: Record<string, any>[] = []) {
  const stack = createSiteConfigStack()
  stack.push({ _priority: SiteConfigPriority.i18n, _context: '@nuxtjs/i18n', url: baseUrl })
  stack.push({ _priority: SiteConfigPriority.config, _context: 'nuxt-site-config:config', url: siteUrl, name: 'Site' })
  for (const entry of extra)
    stack.push(entry)
  return stack
}

describe('findI18nUrlConflict', () => {
  it('reports an i18n baseUrl that overrides site.url with another host', () => {
    const message = findI18nUrlConflict(createStack('https://www.example.com', 'https://example.com'), 'https://example.com')
    expect(message).toContain('example.com')
    expect(message).toContain('www.example.com')
  })

  it('accepts a baseUrl with the same host as site.url', () => {
    expect(findI18nUrlConflict(createStack('https://example.com', 'https://example.com/'), 'https://example.com/')).toBeUndefined()
  })

  it('accepts a baseUrl without site.url', () => {
    expect(findI18nUrlConflict(createStack(undefined, 'https://example.com'), 'https://example.com')).toBeUndefined()
  })

  it('ignores a baseUrl that a higher priority url overrides', () => {
    const stack = createStack('https://www.example.com', 'https://example.com', [
      { _priority: SiteConfigPriority.build, url: 'https://www.example.com' },
    ])
    expect(findI18nUrlConflict(stack, 'https://example.com')).toBeUndefined()
  })

  it('ignores a localhost host', () => {
    expect(findI18nUrlConflict(createStack('https://www.example.com', 'http://localhost:3000'), 'http://localhost:3000')).toBeUndefined()
    expect(findI18nUrlConflict(createStack('http://localhost:3000', 'https://example.com'), 'https://example.com')).toBeUndefined()
  })

  it('ignores a baseUrl that is not a string', () => {
    expect(findI18nUrlConflict(createStack('https://www.example.com', 'https://example.com'), undefined)).toBeUndefined()
  })
})

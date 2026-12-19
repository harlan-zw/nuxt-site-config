import { describe, expect, it } from 'vitest'
import { createSiteConfigStack, validateSiteConfigStack } from '../../packages/site-config/src'

describe('validateSiteConfigStack', () => {
  it('flags a prerender without a url', () => {
    const stack = createSiteConfigStack()
    stack.push({ env: 'production', name: 'Example' })
    const errors = validateSiteConfigStack(stack, { prerender: true })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('url')
  })

  it('accepts a prerender with a url', () => {
    const stack = createSiteConfigStack()
    stack.push({ env: 'production', url: 'https://example.com' })
    expect(validateSiteConfigStack(stack, { prerender: true })).toEqual([])
  })

  it('accepts a missing url outside a prerender', () => {
    const stack = createSiteConfigStack()
    stack.push({ env: 'production' })
    expect(validateSiteConfigStack(stack)).toEqual([])
  })
})

describe('validateSiteConfigStack localhost', () => {
  it.each([
    'http://localhost:3000',
    'http://LOCALHOST:3000',
    'http://127.0.0.1:3000',
    'http://127.0.0.1',
    'http://[::1]:3000',
    'http://[::1]',
    'http://[0:0:0:0:0:0:0:1]',
  ])('flags %s in production', (url) => {
    const stack = createSiteConfigStack()
    stack.push({ env: 'production', url })
    const errors = validateSiteConfigStack(stack)
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('localhost')
  })

  it('accepts a non-loopback IPv6 address in production', () => {
    const stack = createSiteConfigStack()
    stack.push({ env: 'production', url: 'https://[2001:db8::1]:8443' })
    expect(validateSiteConfigStack(stack)).toEqual([])
  })

  it.each(['http://localhost:3000', 'http://127.0.0.1:3000', 'http://[::1]:3000'])('accepts %s in development', (url) => {
    const stack = createSiteConfigStack()
    stack.push({ env: 'development', url })
    expect(validateSiteConfigStack(stack)).toEqual([])
  })
})

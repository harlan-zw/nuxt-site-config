import { afterEach, describe, expect, it, vi } from 'vitest'
import { getNitroOrigin } from '../../packages/module/src/runtime/app/composables/getNitroOrigin'
import { getNitroOrigin as getServerNitroOrigin } from '../../packages/module/src/runtime/server/composables/getNitroOrigin'

vi.mock('nuxt/app', () => ({ useRequestEvent: () => undefined }))

describe('app getNitroOrigin', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ends the client origin with a slash, as the server does', () => {
    vi.stubGlobal('window', { location: { origin: 'https://www.example.com' } })
    const server = getServerNitroOrigin({ context: { siteConfigNitroOrigin: 'https://www.example.com/' } } as any)
    expect(getNitroOrigin()).toBe('https://www.example.com/')
    expect(getNitroOrigin()).toBe(server)
  })
})

import { fileURLToPath } from 'node:url'
import { $fetch, setup } from '@nuxt/test-utils'
import { describe, expect, it } from 'vitest'

await setup({
  rootDir: fileURLToPath(new URL('../fixtures/spa', import.meta.url)),
  server: true,
  build: true,
})

describe('spa', () => {
  it('injects site config into the non-ssr app shell as a JSON script', async () => {
    const html = await $fetch<string>('/')

    expect(html).not.toContain('window.__NUXT_SITE_CONFIG__=')
    const match = html.match(/<script type="application\/json" id="nuxt-site-config">([^<]*)<\/script>/)
    expect(match).not.toBeNull()
    expect(JSON.parse(match![1]!)).toMatchObject({
      name: 'SPA Site',
      url: 'https://spa.example.com',
    })
  })
})

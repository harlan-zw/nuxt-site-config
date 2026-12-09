import type { Nuxt } from '@nuxt/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSiteConfigStack, initSiteConfig, updateSiteConfig, useSiteConfig } from '../../packages/kit/src/init'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('initSiteConfig', () => {
  it('reads user config before the dependency module runs', () => {
    const nuxt = {
      options: {
        site: {
          url: 'https://user.example.com',
          name: 'User Site',
          enabled: true,
          debug: true,
          multiTenancy: [{ hosts: ['private.example.com'], config: { name: 'Private Site' } }],
        },
      },
    } as unknown as Nuxt

    expect(useSiteConfig(nuxt)).toMatchObject({ url: 'https://user.example.com', name: 'User Site' })
    expect(useSiteConfig(nuxt)).not.toHaveProperty('multiTenancy')
    expect(useSiteConfig(nuxt)).not.toHaveProperty('enabled')
    expect(useSiteConfig(nuxt)).not.toHaveProperty('debug')
  })

  it('keeps build environment values above early user config', () => {
    vi.stubEnv('NUXT_SITE_URL', 'https://env.example.com')
    const nuxt = { options: { site: { url: 'https://user.example.com' } } } as Nuxt

    expect(useSiteConfig(nuxt).url).toBe('https://env.example.com')
  })

  it('keeps module contributions when initialization runs later', async () => {
    const nuxt = { options: {} } as Nuxt

    updateSiteConfig({ name: 'Module Site' }, nuxt)
    await initSiteConfig(nuxt)

    expect(useSiteConfig(nuxt).name).toBe('Module Site')
    expect(getSiteConfigStack(nuxt).get().name).toBe('Module Site')
  })

  it('uses the Nuxt environment name before NODE_ENV', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const nuxt = {
      options: {
        envName: 'staging',
      },
    } as Nuxt

    const siteConfig = await initSiteConfig(nuxt)

    expect(siteConfig?.get().env).toBe('staging')
  })

  it('uses NUXT_SITE_ENV before the Nuxt environment name', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NUXT_SITE_ENV', 'preview')
    const nuxt = {
      options: {
        envName: 'staging',
      },
    } as Nuxt

    const siteConfig = await initSiteConfig(nuxt)

    expect(siteConfig?.get().env).toBe('preview')
  })

  it('falls back to NODE_ENV without a Nuxt environment name', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const nuxt = {
      options: {},
    } as Nuxt

    const siteConfig = await initSiteConfig(nuxt)

    expect(siteConfig?.get().env).toBe('production')
  })
})

describe('initSiteConfig platform variables', () => {
  it('uses the Vercel production domain, not the deployment URL', async () => {
    vi.stubEnv('VERCEL_URL', 'my-site-abc123.vercel.app')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'my-site.com')

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get().url).toBe('https://my-site.com')
  })

  it('uses the Nuxt prefixed Vercel production domain', async () => {
    vi.stubEnv('NUXT_ENV_VERCEL_PROJECT_PRODUCTION_URL', 'my-site.com')

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get().url).toBe('https://my-site.com')
  })

  it('ignores per-deployment URLs from Vercel and Cloudflare Pages', async () => {
    vi.stubEnv('VERCEL_URL', 'my-site-abc123.vercel.app')
    vi.stubEnv('NUXT_ENV_VERCEL_URL', 'my-site-abc123.vercel.app')
    vi.stubEnv('CF_PAGES_URL', 'https://abc123.my-site.pages.dev')

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get().url).toBeUndefined()
  })

  it('keeps the Netlify main site address', async () => {
    vi.stubEnv('URL', 'https://www.example.com')

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get().url).toBe('https://www.example.com')
  })

  it('resolves a Vercel preview build to a preview env that is not indexable', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL_ENV', 'preview')

    const siteConfig = await initSiteConfig({ options: { envName: 'production' } } as Nuxt)

    expect(siteConfig?.get()).toMatchObject({ env: 'preview', indexable: false })
  })

  it.each(['deploy-preview', 'branch-deploy'])('resolves a Netlify %s build to a preview env that is not indexable', async (context) => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NETLIFY', 'true')
    vi.stubEnv('CONTEXT', context)

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get()).toMatchObject({ env: 'preview', indexable: false })
  })

  it('keeps production builds indexable', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL_ENV', 'production')

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get()).toMatchObject({ env: 'production', indexable: true })
  })

  it('ignores CONTEXT outside Netlify', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NETLIFY', '')
    vi.stubEnv('CONTEXT', 'deploy-preview')

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get().env).toBe('production')
  })

  it.each(['qa', 'development'])('keeps production for VERCEL_ENV=%s', async (vercelEnv) => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL_ENV', vercelEnv)

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get().env).toBe('production')
  })

  it('reads the Nuxt prefixed VERCEL_ENV', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NUXT_ENV_VERCEL_ENV', 'preview')

    const siteConfig = await initSiteConfig({ options: {} } as Nuxt)

    expect(siteConfig?.get()).toMatchObject({ env: 'preview', indexable: false })
  })

  it('keeps an explicit Nuxt environment name and dev builds', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL_ENV', 'preview')

    const staging = await initSiteConfig({ options: { envName: 'staging' } } as Nuxt)
    const dev = await initSiteConfig({ options: { envName: 'development' } } as Nuxt)

    expect(staging?.get().env).toBe('staging')
    expect(dev?.get().env).toBe('development')
  })

  it('lets NUXT_SITE_ENV and site.env override the platform env', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL_ENV', 'preview')

    const fromConfig = await initSiteConfig({ options: { site: { env: 'production' } } } as unknown as Nuxt)
    vi.stubEnv('NUXT_SITE_ENV', 'staging')
    const fromEnv = await initSiteConfig({ options: {} } as Nuxt)

    expect(fromConfig?.get().env).toBe('production')
    expect(fromEnv?.get().env).toBe('staging')
  })
})

import type { SiteConfigInput } from '../packages/site-config/src'
import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import siteConfigPlugin from '../packages/module/src/runtime/app/plugins/0.siteConfig'
import i18nPlugin from '../packages/module/src/runtime/app/plugins/i18n'
import i18nMicroPlugin from '../packages/module/src/runtime/app/plugins/i18n-micro'
import { createSiteConfigStack, SiteConfigPriority } from '../packages/site-config/src'

const request = vi.hoisted(() => ({ event: undefined as any, app: undefined as any, state: undefined as any }))
vi.mock('nuxt/app', () => ({
  defineNuxtPlugin: (plugin: any) => plugin.setup,
  useRequestURL: () => new URL('https://example.com/'),
  useRequestEvent: () => request.event,
  useNuxtApp: () => request.app,
  useRuntimeConfig: () => ({ 'nuxt-site-config': { debug: false }, 'public': { i18nConfig: { defaultLocale: 'en' } } }),
  useState: () => request.state,
}))
vi.mock('#build/nuxt-site-config/i18n-plugin-deps.mjs', () => ({ i18nPluginDeps: [] }))

const I18N_URL = 'https://example.com'
const SITE_URL = 'https://www.example.com'

function createI18n(locale = ref('en')) {
  return {
    locale,
    defaultLocale: 'en',
    locales: [{ code: 'en', language: 'en-US' }, { code: 'fr', language: 'fr-FR' }],
    localeProperties: computed(() => ({ language: locale.value === 'fr' ? 'fr-FR' : 'en-US' })),
    baseUrl: I18N_URL,
    te: () => true,
    t: (key: string) => `${locale.value}:${key}`,
  }
}

function createMicroApp() {
  return {
    $getLocale: () => 'en',
    $getLocales: () => [{ code: 'en', language: 'en-US' }],
    $ts: () => 'Translated',
  }
}

// the request stack before the app plugins run: the module pushes i18n.baseUrl at build time
function createRequestStack(entries: SiteConfigInput[]) {
  const stack = createSiteConfigStack()
  stack.push({ _priority: SiteConfigPriority.i18n, _context: '@nuxtjs/i18n', url: I18N_URL })
  for (const entry of entries)
    stack.push(entry)
  return stack
}

// run the plugins the way the server or client runtime runs them
async function runApp(entries: SiteConfigInput[], plugin: 'i18n' | 'i18n-micro') {
  const app: any = { hooks: { hook: () => {} } }
  Object.assign(app, plugin === 'i18n' ? { $i18n: createI18n() } : createMicroApp())
  request.app = app
  if (import.meta.server) {
    request.event = { context: { siteConfig: createRequestStack(entries) } }
  }
  else {
    // the server payload: the request stack resolved with the server i18n entry
    const serverStack = createRequestStack(entries)
    serverStack.push({
      _priority: SiteConfigPriority.i18n,
      _context: plugin,
      ...(plugin === 'i18n' ? { url: I18N_URL, name: 'en:nuxtSiteConfig.name' } : { name: 'Translated' }),
      currentLocale: 'en-US',
    })
    request.state = ref(serverStack.get({ resolveRefs: true }))
    request.event = undefined
  }
  const { provide } = await siteConfigPlugin(app) as any
  app.$nuxtSiteConfig = provide.nuxtSiteConfig
  await (plugin === 'i18n' ? i18nPlugin : i18nMicroPlugin)(app)
  return { app, stack: provide.nuxtSiteConfig }
}

describe('site config hydration', () => {
  it.each([
    ['runtime', { _priority: SiteConfigPriority.runtime, url: SITE_URL }, SITE_URL],
    ['build env', { _priority: SiteConfigPriority.build, url: SITE_URL }, SITE_URL],
    ['route rules', { url: SITE_URL }, SITE_URL],
    ['nuxt config', { _priority: SiteConfigPriority.config, url: SITE_URL }, I18N_URL],
  ])('resolves the same url as the server for a %s url and an i18n baseUrl', async (_, entry, expected) => {
    const { stack } = await runApp([entry], 'i18n')
    expect(stack.get({ resolveRefs: true }).url).toBe(expected)
  })

  it.skipIf(!import.meta.client)('follows locale changes after hydration', async () => {
    const { app, stack } = await runApp([{ _priority: SiteConfigPriority.runtime, url: SITE_URL }], 'i18n')
    app.$i18n.locale.value = 'fr'
    await nextTick()
    expect(stack.get({ resolveRefs: true })).toMatchObject({
      url: SITE_URL,
      currentLocale: 'fr-FR',
      name: 'fr:nuxtSiteConfig.name',
    })
  })

  it.skipIf(!import.meta.client)('follows locale changes when hydrating a no SSR payload', async () => {
    // without SSR the app plugins do not run on the server, so the payload holds only the request stack
    const payload = createRequestStack([{ _priority: SiteConfigPriority.config, url: SITE_URL, name: 'Site' }]).get({ resolveRefs: true })
    vi.stubGlobal('window', { __NUXT_SITE_CONFIG__: payload })
    request.state = ref(undefined)
    const app: any = { $i18n: createI18n() }
    request.app = app
    const { provide } = await siteConfigPlugin(app) as any
    app.$nuxtSiteConfig = provide.nuxtSiteConfig
    await i18nPlugin(app)
    vi.unstubAllGlobals()
    app.$i18n.locale.value = 'fr'
    await nextTick()
    expect(provide.nuxtSiteConfig.get({ resolveRefs: true })).toMatchObject({
      url: I18N_URL,
      currentLocale: 'fr-FR',
      name: 'fr:nuxtSiteConfig.name',
    })
  })

  it.skipIf(!import.meta.client)('hydrates a no SSR payload from the JSON script element and preserves escaped values', async () => {
    const payload = createRequestStack([{
      _priority: SiteConfigPriority.config,
      url: SITE_URL,
      name: 'Site </script><script>alert(1)</script>',
    }]).get({ resolveRefs: true })
    const win: Record<string, any> = {}
    vi.stubGlobal('window', win)
    vi.stubGlobal('document', {
      getElementById: (id: string) => id === 'nuxt-site-config'
        ? { textContent: JSON.stringify(payload).replaceAll('<', '\\u003C') }
        : null,
    })
    request.state = ref(undefined)
    const app: any = { $i18n: createI18n() }
    request.app = app
    const { provide } = await (async () => {
      try {
        return await siteConfigPlugin(app) as any
      }
      finally {
        vi.unstubAllGlobals()
      }
    })()
    app.$nuxtSiteConfig = provide.nuxtSiteConfig

    expect(provide.nuxtSiteConfig.get({ resolveRefs: true })).toMatchObject({
      url: I18N_URL,
      name: 'Site </script><script>alert(1)</script>',
    })
    expect(win.__NUXT_SITE_CONFIG__).toMatchObject({
      url: I18N_URL,
      name: 'Site </script><script>alert(1)</script>',
    })
  })

  it('keeps a build env name over nuxt-i18n-micro, as the server does', async () => {
    const { stack } = await runApp([{ _priority: SiteConfigPriority.build, name: 'Env Name' }], 'i18n-micro')
    expect(stack.get({ resolveRefs: true }).name).toBe('Env Name')
  })
})

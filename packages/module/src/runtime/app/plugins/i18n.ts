import { defineNuxtPlugin, useRequestURL } from 'nuxt/app'
import { resolveCanonicalLocaleDomain } from 'nuxtseo-shared/i18n-runtime'
import { SiteConfigPriority } from 'site-config-stack'
import { hasProtocol, parseURL } from 'ufo'
import { computed, toValue, watch } from 'vue'
// @ts-expect-error untyped
import { i18nPluginDeps } from '#build/nuxt-site-config/i18n-plugin-deps.mjs'
import { createServerGetter } from './i18n-server'
import { getSiteConfigStack } from './i18n-shared'

function resolveDefaultLocale(i18n: any): string | undefined {
  const locale = toValue(i18n.locales).find((l: any) => l.code === i18n.defaultLocale)
  return locale?.language || locale?.iso || i18n.defaultLocale
}

// @nuxtjs/i18n resolves its baseUrl as joinURL(baseUrl, app.baseURL), so the value
// either has no host or carries the app base path. A site url must be an origin, keep
// only the protocol and host and let lower priority config provide the url otherwise.
function resolveSiteUrlOrigin(url: string | undefined): string | undefined {
  if (!url || url.startsWith('/'))
    return undefined
  const absolute = hasProtocol(url, { acceptRelative: true, strict: false }) ? url : `https://${url}`
  const { protocol, host } = parseURL(absolute)
  return host ? `${protocol}//${host}` : undefined
}

function resolveI18nUrl(i18n: any, requestProtocol: string): string | undefined {
  const baseUrl = toValue(i18n.baseUrl) || undefined
  if (!toValue(i18n.differentDomains))
    return resolveSiteUrlOrigin(baseUrl)

  const locales = toValue(i18n.locales)
  const defaultLocale = locales.find((locale: any) => locale.code === toValue(i18n.defaultLocale))
  const domain = resolveCanonicalLocaleDomain(toValue(i18n.localeProperties), defaultLocale)
  if (!domain)
    return resolveSiteUrlOrigin(baseUrl)
  return resolveSiteUrlOrigin(hasProtocol(domain, { strict: true }) ? domain : `${requestProtocol}//${domain}`)
}

function resolveCurrentLocale(i18n: any): string | undefined {
  const properties = toValue(i18n.localeProperties)
  if (properties.language)
    return properties.language
  return resolveDefaultLocale(i18n)
}

function resolveDescription(i18n: any): string | undefined {
  return i18n.te('nuxtSiteConfig.description') ? i18n.t('nuxtSiteConfig.description') : undefined
}

function resolveName(i18n: any): string | undefined {
  return i18n.te('nuxtSiteConfig.name') ? i18n.t('nuxtSiteConfig.name') : undefined
}

export default defineNuxtPlugin({
  name: 'nuxt-site-config:i18n',
  dependsOn: i18nPluginDeps,
  setup(nuxtApp) {
    const i18n = nuxtApp.$i18n
    if (!i18n)
      return
    const stack = getSiteConfigStack()
    const requestProtocol = useRequestURL().protocol
    const i18nBaseUrl = toValue((i18n as any).baseUrl)
    if (i18nBaseUrl) {
      const siteConfig = stack!.get({ resolveRefs: true })
      const currentUrl = siteConfig.url
      if (currentUrl && !currentUrl.includes('localhost')) {
        const i18nURL = parseURL(i18nBaseUrl, 'https://')
        const siteConfigURL = parseURL(currentUrl, 'https://')
        // if host matches ignore
        if (i18nURL.host && i18nURL.host !== siteConfigURL.host) {
          if (siteConfig.env === 'production') {
            console.error(`[Nuxt Site Config] Your I18n baseUrl \`${i18nURL.host}\` doesn't match your site url ${siteConfigURL.host}. This will cause production SEO issues. Either provide a matching baseUrl or remove the site url config.`)
          }
        }
      }
    }

    // Resolve after middleware sets the no_prefix locale, including during streamed rendering.
    // Nuxt owns i18n during SSR. The event must not extend that ownership after SSR or errors.
    if (import.meta.server) {
      const target = new WeakRef(i18n)
      stack!.push({
        _priority: SiteConfigPriority.i18n,
        _context: '@nuxtjs/i18n',
        url: createServerGetter(target, resolveI18nUrl, requestProtocol),
        defaultLocale: createServerGetter(target, resolveDefaultLocale),
        currentLocale: createServerGetter(target, resolveCurrentLocale),
        description: createServerGetter(target, resolveDescription),
        name: createServerGetter(target, resolveName),
      })
      return
    }

    // On client: use computed + watch for reactive locale changes
    const defaultLocale = computed(() => resolveDefaultLocale(i18n))
    const i18nUrl = computed(() => resolveI18nUrl(i18n, requestProtocol))
    const currentLocale = computed(() => resolveCurrentLocale(i18n))
    const description = computed(() => resolveDescription(i18n))
    const name = computed(() => resolveName(i18n))

    let siteConfigEntry: (() => void) | undefined
    watch((i18n as any).locale, () => {
      if (siteConfigEntry)
        siteConfigEntry()
      // the same priority as the server entry, so higher priority config keeps winning after hydration
      siteConfigEntry = stack!.push({
        _priority: SiteConfigPriority.i18n,
        _context: '@nuxtjs/i18n',
        url: i18nUrl,
        defaultLocale,
        currentLocale,
        description,
        name,
      })
    }, {
      immediate: true,
    })
  },
})

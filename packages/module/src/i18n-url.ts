import type { SiteConfigStack } from 'site-config-stack'
import { parseURL } from 'ufo'

const PORT_SUFFIX_RE = /:\d+$/

function resolveHost(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url)
    return undefined
  return parseURL(url, 'https://').host || undefined
}

function isLocalhost(host: string): boolean {
  const hostname = host.replace(PORT_SUFFIX_RE, '')
  return hostname === 'localhost' || hostname === '127.0.0.1'
}

/**
 * The i18n `baseUrl` overrides `site.url` at build time. The runtime i18n plugin
 * compares against the resolved url, which is the `baseUrl` itself, so it cannot see this case.
 *
 * Returns a warning when the `baseUrl` wins the resolved url and its host differs from `site.url`.
 */
export function findI18nUrlConflict(stack: SiteConfigStack, baseUrl: unknown): string | undefined {
  const i18nHost = resolveHost(baseUrl)
  const siteUrl = stack.stack.find(entry => entry._context === 'nuxt-site-config:config')?.url
  const siteHost = resolveHost(siteUrl)
  if (!i18nHost || !siteHost || i18nHost === siteHost || isLocalhost(i18nHost) || isLocalhost(siteHost))
    return undefined
  // a higher priority url, such as NUXT_SITE_URL, wins over the baseUrl: the runtime check covers it
  if (resolveHost(stack.get().url) !== i18nHost)
    return undefined
  return `i18n baseUrl host "${i18nHost}" overrides site url host "${siteHost}". Set the same host in both, or remove site.url.`
}

import type { SiteConfigResolved } from 'site-config-stack'
import { defineNuxtPlugin, useRequestEvent, useRuntimeConfig, useState } from 'nuxt/app'
import { createSiteConfigStack, SiteConfigPriority } from 'site-config-stack'

export default defineNuxtPlugin({
  name: 'nuxt-site-config:init',
  enforce: 'pre',
  async setup(nuxtApp) {
    const event = import.meta.server ? useRequestEvent() : undefined
    const stack = import.meta.server ? event?.context?.siteConfig : createSiteConfigStack()
    const state = useState<SiteConfigResolved | undefined>('site-config')
    if (import.meta.server) {
      nuxtApp.hooks.hook('app:rendered', () => {
        // this is the last point before we render it for the client-side, let's validate it
        state.value = (stack as any)?.get({
          debug: (useRuntimeConfig() as any)['nuxt-site-config'].debug,
          resolveRefs: true,
        })
        if (event?.context)
          (event.context as Record<string, unknown>)._siteConfigInPayload = true
      })
    }

    if (import.meta.client) {
      let store = state.value
      if (!store) {
        const text = typeof document !== 'undefined' ? document.getElementById('nuxt-site-config')?.textContent : undefined
        store = text
          ? ((window as any).__NUXT_SITE_CONFIG__ = JSON.parse(text))
          : (window as any).__NUXT_SITE_CONFIG__
      }
      store ||= {}
      for (const k in store) {
        if (k[0] !== '_') {
          // keep the server priority, including runtime (0), so later client entries resolve as on the server
          stack!.push({ [k]: store[k], _priority: store._priority?.[k] ?? SiteConfigPriority.build })
        }
      }
    }
    return {
      provide: {
        nuxtSiteConfig: stack,
      },
    }
  },
})

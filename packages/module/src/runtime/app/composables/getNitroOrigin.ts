import type { RequestEvent } from 'nuxt/server'
import { useRequestEvent } from 'nuxt/app'

export function getNitroOrigin(e?: Pick<RequestEvent, 'context'>): string {
  if (import.meta.server) {
    e = e || useRequestEvent()
    return e?.context?.siteConfigNitroOrigin || ''
  }
  // match the server origin, which ends in a slash
  return `${window.location.origin}/`
}

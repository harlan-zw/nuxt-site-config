import type { SiteConfigInput } from 'site-config-stack'
import { readFile } from 'node:fs/promises'
import { dirname, relative } from 'node:path'
import {
  addImports,
  addPlugin,
  addPrerenderRoutes,
  addServerHandler,
  addServerImports,
  addServerPlugin,
  addServerTemplate,
  addTemplate,
  addTypeTemplate,
  createResolver,
  defineNuxtModule,
  hasNuxtModule,
  hasNuxtModuleCompatibility,
  useLogger,
} from '@nuxt/kit'
import { getSiteConfigStack, initSiteConfig, updateSiteConfig } from 'nuxt-site-config-kit'
import { setupDevToolsUI } from 'nuxtseo-shared/devtools'
import { renderNitroTypeAugmentations, setupNitroRuntimeCompatibility, setupRuntimeAliases } from 'nuxtseo-shared/kit'
import { SiteConfigPriority, validateSiteConfigStack } from 'site-config-stack'
import { parseURL } from 'ufo'
import { findI18nUrlConflict } from './i18n-url.ts'

const PORT_SUFFIX_RE = /:\d+$/

export interface ModuleOptions extends SiteConfigInput {
  /**
   * Enable the module.
   *
   * @default true
   */
  enabled?: boolean
  /**
   * Enable debug mode.
   *
   * @default false
   */
  debug: boolean
  /**
   * Configure multi-tenancy apps at build-time.
   */
  multiTenancy?: { hosts: string[], config: SiteConfigInput }[]
}

export interface ModuleRuntimeConfig {
  site: SiteConfigInput
}

export interface ModuleHooks {
  'site-config:resolve': () => void
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'nuxt-site-config',
    compatibility: {
      nuxt: '^4.6.0 || ^5.0.0-0',
    },
    configKey: 'site',
  },
  moduleDependencies: {
    '@nuxtjs/i18n': {
      version: '>=8',
      optional: true,
    },
    'nuxt-i18n-micro': {
      version: '>=1',
      optional: true,
    },
  },
  defaults(nuxt) {
    return {
      enabled: true,
      debug: nuxt.options.debug || false,
    }
  },
  async setup(config, nuxt) {
    const { resolve, resolvePath } = createResolver(import.meta.url)
    const { name, version } = JSON.parse(await readFile(resolve('../package.json'), 'utf8'))
    const logger = useLogger(name)
    logger.level = config.debug ? 4 : 3
    if (config.enabled === false) {
      logger.debug('The module is disabled, skipping setup.')
      return
    }
    const nitroCompatibility = setupNitroRuntimeCompatibility(nuxt)
    // Workspace realpaths do not contain their package name. Include both identities.
    const runtimeImports = ['nuxt-site-config-kit/util', 'site-config-stack']
    const runtimeDirectories = await Promise.all(runtimeImports.map(async path => dirname(await resolvePath(path))))
    const runtimeInline = ['nuxt-site-config-kit', 'site-config-stack', ...runtimeDirectories]
    const nitroOptions = nuxt.options.nitro as {
      noExternals?: boolean | (string | RegExp)[]
      externals?: { inline?: (string | RegExp)[] }
    }
    if (nitroCompatibility._tag === 'nitro-v3') {
      if (nitroOptions.noExternals !== true) {
        const inline = Array.isArray(nitroOptions.noExternals) ? nitroOptions.noExternals : []
        // Nitro 3 bundles only what this list names when it prerenders. The
        // server runtime imports the `#nuxtseo/*` aliases, which resolve only
        // inside the bundle, so Node cannot load it as an external file.
        for (const path of [...runtimeInline, resolve('./runtime/server')]) {
          if (!inline.includes(path))
            inline.push(path)
        }
        nitroOptions.noExternals = inline
      }
    }
    else {
      nitroOptions.externals ||= {}
      nitroOptions.externals.inline ||= []
      for (const path of runtimeInline) {
        if (!nitroOptions.externals.inline.includes(path))
          nitroOptions.externals.inline.push(path)
      }
    }

    await initSiteConfig()
    // Replace the early seed with the module's merged options.
    const stack = getSiteConfigStack().stack
    const seedIndex = stack.findIndex(entry => entry._context === 'nuxt-site-config:init')
    if (seedIndex !== -1)
      stack.splice(seedIndex, 1)
    // module options are not site config: keep them out of the stack, since the
    // resolved config ships to the client payload (multiTenancy holds every tenant)
    const { enabled: _enabled, debug: _debug, multiTenancy: _multiTenancy, ...siteConfigInput } = config
    const userSiteConfig = {
      // we should allow environment variables to override the site config
      _priority: SiteConfigPriority.config,
      _context: 'nuxt-site-config:config',
      ...siteConfigInput,
    }
    // push now so modules can read the user's config during setup
    const removeUserSiteConfig = updateSiteConfig(userSiteConfig)

    const loggedErrors = new Set<string>()
    // set below when an i18n module is installed
    let i18nBaseUrl: unknown
    // a prerender has no request origin, so a missing url silently makes absolute URLs relative
    nuxt.hook('nitro:init', (nitro) => {
      nitro.hooks.hook('prerender:init', () => {
        // the modules:done validation already logged every other error
        const errors = validateSiteConfigStack(getSiteConfigStack(), { dev: nuxt.options.dev, prerender: true })
          .filter(error => !loggedErrors.has(error))
        if (errors.length > 0) {
          logger.warn('[Nuxt Site Config] Invalid config for prerendering, please correct:')
          for (const error of errors)
            logger.log(`  - ${error}`)
          logger.log('')
        }
      })
    })

    // merge the site config into the runtime config once modules are done extending it
    nuxt.hook('modules:done', async () => {
      // modules push at the same priority during setup: re-push the user's config so it wins over them,
      // while the site-config:resolve hook can still override it
      removeUserSiteConfig()
      updateSiteConfig(userSiteConfig)
      await nuxt.callHook('site-config:resolve')
      // let's validate the stack
      const errors = validateSiteConfigStack(getSiteConfigStack(), { dev: nuxt.options.dev })
      errors.forEach(error => loggedErrors.add(error))
      if (errors.length > 0) {
        logger.warn('[Nuxt Site Config] Invalid config provided, please correct:')
        for (const error of errors)
          logger.log(`  - ${error}`)
        logger.log('')
      }
      const i18nUrlConflict = findI18nUrlConflict(getSiteConfigStack(), i18nBaseUrl)
      if (i18nUrlConflict)
        logger.warn(`[Nuxt Site Config] ${i18nUrlConflict}`)
      nuxt.options.runtimeConfig['nuxt-site-config'] = {
        stack: getSiteConfigStack().stack,
        version: version!,
        debug: config.debug,
        multiTenancy: (config.multiTenancy || [])?.map((t) => {
          // normalize hosts, strip ports so dev-mode matching works (e.g. example.com.local:3000)
          t.hosts = (t.hosts || []).map(h => parseURL(h, 'https://').host?.replace(PORT_SUFFIX_RE, '').toLowerCase()).filter(Boolean) as string[]
          if (!t.hosts.length) {
            return false
          }
          return t
        }).filter(Boolean),
      }
    })

    addTypeTemplate({
      filename: 'module/nuxt-site-config.d.ts',
      getContents: (data) => {
        const typesPath = relative(resolve(data.nuxt!.options.rootDir, data.nuxt!.options.buildDir, 'module'), resolve('runtime/types')).replaceAll('\\', '/')
        const nitroTypes = renderNitroTypeAugmentations(nitroCompatibility, {
          routeRules: `site?: import('${typesPath}').SiteConfigInput`,
          routeConfig: `site?: import('${typesPath}').SiteConfig`,
          runtimeHooks: `'site-config:init': (ctx: import('${typesPath}').HookSiteConfigInitContext) => void | Promise<void>`,
          eventContext: `siteConfig?: import('${typesPath}').SiteConfigStack
siteConfigNitroOrigin?: string`,
        })
        return `// Generated by nuxt-site-config

${nitroTypes}


declare module '@nuxt/schema' {
  interface Nuxt {
    _siteConfig?: import('${typesPath}').SiteConfigStack
  }
}
declare module 'nuxt/app' {
  interface NuxtApp {
     $nuxtSiteConfig: import('${typesPath}').SiteConfigStack
  }
}
declare module '#app' {
  interface NuxtApp {
    $nuxtSiteConfig: import('${typesPath}').SiteConfigStack
  }
}


declare global {
  interface Window {
    __NUXT_SITE_CONFIG__: import('${typesPath}').SiteConfigResolved
  }
}

export {}
`
      },
    }, {
      nitro: true,
      nuxt: true,
    })

    setupRuntimeAliases({ namespace: '#site-config', app: resolve('./runtime/app'), server: resolve('./runtime/server') }, nuxt)
    addImports(['getNitroOrigin', 'updateSiteConfig', 'useNitroOrigin', 'useSiteConfig', 'createSitePathResolver', 'withSiteTrailingSlash', 'withSiteUrl']
      .map(name => ({ name, from: '#site-config/app' })))

    // on prerender

    if (process.env.playground) {
      nuxt.options.alias['site-config-stack/urls'] = resolve('../../site-config/src/urls')
      nuxt.options.alias['site-config-stack'] = resolve('../../site-config/src/index')
    }

    addServerImports(['getNitroOrigin', 'getSiteConfig', 'getSiteIndexable', 'updateSiteConfig', 'useNitroOrigin', 'createSitePathResolver', 'withSiteTrailingSlash', 'withSiteUrl', 'initRequestSiteConfig']
      .map(name => ({ name, from: '#site-config/server' })))
    nuxt.options.alias['#site-config'] = resolve('./runtime')
    // add site-config-stack to transpile
    nuxt.options.build.transpile.push('site-config-stack')

    addServerTemplate({
      filename: '#nuxt-site-config/no-ssr.mjs',
      getContents: () => `export const NUXT_SITE_CONFIG_NO_SSR = ${nuxt.options.ssr === false}`,
    })

    addPlugin({
      src: resolve('./runtime/app/plugins/0.siteConfig'),
    })
    if (hasNuxtModule('@nuxtjs/i18n')) {
      const isNuxtI18nV9 = await hasNuxtModuleCompatibility('@nuxtjs/i18n', '>=9')
      addTemplate({
        filename: 'nuxt-site-config/i18n-plugin-deps.mjs',
        dependsOn: [],
        getContents() {
          const v9 = ['i18n:plugin', 'i18n:plugin:ssg-detect', 'i18n:plugin:route-locale-detect']
          const v8 = ['i18n:plugin']
          return `export const i18nPluginDeps = ${JSON.stringify(isNuxtI18nV9 ? v9 : v8)}`
        },
      })
      addPlugin({
        src: resolve('./runtime/app/plugins/i18n'),
      })

      // @ts-expect-error untyped
      const baseUrl = nuxt.options.i18n?.baseUrl
      i18nBaseUrl = baseUrl
      // @ts-expect-error untyped
      const locale = nuxt.options.i18n?.locales?.find(l => l.code === nuxt.options.i18n?.defaultLocale)
      updateSiteConfig({
        _priority: SiteConfigPriority.i18n,
        _context: '@nuxtjs/i18n',
        url: typeof baseUrl === 'string' ? baseUrl : undefined,
        // @ts-expect-error untyped
        defaultLocale: locale?.language || locale?.iso || nuxt.options.i18n?.defaultLocale,
      })
    }
    else if (hasNuxtModule('nuxt-i18n-micro')) {
      addPlugin({
        src: resolve('./runtime/app/plugins/i18n-micro'),
      })
      // @ts-expect-error untyped
      const baseUrl = nuxt.options.i18n?.baseUrl
      i18nBaseUrl = baseUrl
      // @ts-expect-error untyped
      const locale = nuxt.options.i18n?.locales?.find(l => l.code === nuxt.options.i18n?.defaultLocale)
      updateSiteConfig({
        _priority: SiteConfigPriority.i18n,
        _context: 'nuxt-i18n-micro',
        url: typeof baseUrl === 'string' ? baseUrl : undefined,
        // @ts-expect-error untyped
        defaultLocale: locale?.language || locale?.iso || nuxt.options.i18n?.defaultLocale,
      })
    }

    // resolve site config before any server middleware, including the user's own.
    // Prepend the plugin so its request hook runs before a hook from `nitro.plugins`
    // or from a module installed earlier.
    nuxt.options.nitro.plugins = [
      resolve('./runtime/server/plugins/init').replaceAll('\\', '/'),
      ...(nuxt.options.nitro.plugins || []),
    ]
    // fallback for requests that skip the request hook
    addServerHandler({
      middleware: true,
      handler: resolve('./runtime/server/middleware/init'),
    })

    if (config.debug || nuxt.options.dev) {
      addServerHandler({
        route: '/__site-config__/debug.json',
        handler: resolve('./runtime/server/routes/__site-config__/debug'),
      })

      // @ts-expect-error accessing private property
      if (nuxt.options._generate)
        addPrerenderRoutes('/__site-config__/debug.json')
    }

    if (nuxt.options.dev) {
      setupDevToolsUI({
        route: '/__nuxt-site-config',
        name: 'nuxt-site-config',
        title: 'Site Config',
        icon: 'carbon:settings-check',
      }, resolve)
    }

    // injects the payload for non-ssr templates
    addServerPlugin(resolve('./runtime/server/plugins/injectState'))
  },
})

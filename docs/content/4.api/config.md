---
title: Nuxt Config
description: The config options available for Nuxt Site Config.
relatedPages:
  - path: /docs/site-config/guides/how-it-works
    title: How it works
  - path: /docs/site-config/guides/setting-site-config
    title: Recommended Config
  - path: /docs/robots/api/config
    title: Nuxt Config
---

## `enabled: boolean`{lang="ts"}

- Default: `true`{lang="ts"}

Whether site config activates for this project.

## `debug: boolean`{lang="ts"}

- Default: `false`{lang="ts"}

Whether to activate debug mode for site config.

## `multiTenancy: { hosts: string[]; config: SiteConfigInput }[]`{lang="ts"}

- Default: `[]`{lang="ts"}

Configure multiple sites with different configurations based on the host. Each site configuration requires:

- `hosts`: An array of hostnames that should use this configuration
- `config`: The site configuration to use when the hostname matches

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  site: {
    multiTenancy: [
      {
        hosts: ['www.example.com', 'example.com', 'local.example.com'],
        config: {
          name: 'Example',
          description: 'Example description',
          url: 'example.com',
          defaultLocale: 'en',
          currentLocale: 'en',
        },
      },
      {
        hosts: ['www.foo.com', 'foo.com', 'local.foo.com'],
        config: {
          url: 'foo.com',
          name: 'Foo',
          description: 'Foo description',
        },
      },
    ]
  }
})
```

## `url: string`{lang="ts"}

The canonical site URL. If you do not set it on [Vercel](https://vercel.com) or [Netlify](https://netlify.com), Site Config reads the production domain from the host's environment variables. See [How it works](/docs/site-config/guides/how-it-works) for details.

## `env: string`{lang="ts"}

- Default: the Nuxt environment name (`nuxi build --envName`), then `process.env.NODE_ENV`{lang="ts"}

The environment the site is running in.

On Vercel and Netlify, a preview build resolves to `'preview'` when the default would be `'production'`.

`NUXT_SITE_ENV` takes priority over this default when configured.

## `name: string`{lang="ts"}

The name of the site. On [Vercel](https://vercel.com) and Netlify, this is automatically populated from hosting environment variables if not explicitly set. See [How it works](/docs/site-config/guides/how-it-works) for details.

## `indexable: boolean`{lang="ts"}

- Default: `siteConfig.env === 'production'`{lang="ts"}

Whether the site can be indexed by search engines.

If you set `NUXT_SITE_INDEXABLE`, the values `false`, `0`, `no`, and `off` disable indexing. Case does not matter. Other values enable it.

## `trailingSlash: boolean`{lang="ts"}

- Default: `false`{lang="ts"}

Whether to add trailing slashes to the URLs.

`NUXT_SITE_TRAILING_SLASH` reads values the same way as `NUXT_SITE_INDEXABLE`.

## `fileExtensions: string[]`{lang="ts"}

Add file extensions to the built-in list. Site Config skips trailing slash changes for URLs with these extensions.
Extensions match without regard to case. The leading dot is optional.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  site: {
    trailingSlash: true,
    fileExtensions: ['mrc'],
  },
})
```

## `defaultLocale: string`{lang="ts"}

The default locale of the site.

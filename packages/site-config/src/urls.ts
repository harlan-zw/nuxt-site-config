import type { SiteConfigResolved } from './type'
import {
  hasProtocol,
  parseURL,
  withBase,
  withLeadingSlash,
  withoutTrailingSlash,
  withTrailingSlash,
} from 'ufo'

const FILE_EXT_RE = /\.[0-9a-z]+$/i
// a scheme without `//`, such as `mailto:`, `tel:` or `javascript:`, has no path to fix
const NON_HIERARCHICAL_RE = /^[a-z][a-z\d+.-]*:(?!\/\/)/i
const LEADING_PATH_CHAR_RE = /^[/?#]/

// a base without a trailing slash must end at a segment boundary: `/docs` matches `/docs/a`, not `/docsearch`
function endsAtSegment(path: string, base: string): boolean {
  if (base.endsWith('/') || path.length === base.length)
    return true
  const next = path[base.length]
  return next === '/' || next === '?' || next === '#'
}

export function resolveSitePath(pathOrUrl: string, options: Pick<SiteConfigResolved, 'trailingSlash' | 'fileExtensions'> & { siteUrl: string, base?: string, absolute?: boolean, withBase?: boolean }): string {
  // a non hierarchical url, such as `mailto:`, has no site path to resolve
  if (NON_HIERARCHICAL_RE.test(pathOrUrl))
    return pathOrUrl
  let path = pathOrUrl
  // check we should check what we're working with, either an absolute or relative path
  if (hasProtocol(pathOrUrl, { strict: false, acceptRelative: true })) {
    // need to extract just the path
    const parsed = parseURL(pathOrUrl)
    // keep the query and hash, the same as a relative input
    const suffix = `${parsed.search || ''}${parsed.hash || ''}`
    path = suffix ? `${parsed.pathname || '/'}${suffix}` : parsed.pathname
  }
  const base = withLeadingSlash(options.base || '/')
  if (base !== '/' && path.startsWith(base) && endsAtSegment(path, base)) {
    // remove the base from the path, it will be re-added if we need it
    path = path.slice(base.length)
    // keep the remainder a path, so `/docs/javascript:x` cannot turn into a scheme
    if (path && !LEADING_PATH_CHAR_RE.test(path))
      path = `/${path}`
  }
  let origin = withoutTrailingSlash(options.absolute ? options.siteUrl : '')
  if (base !== '/' && origin.endsWith(base)) {
    // remove the base from the path, it will be re-added if we need it
    origin = origin.slice(0, origin.indexOf(base))
  }
  const baseWithOrigin = options.withBase ? withBase(base, origin || '/') : origin
  const resolvedUrl = withBase(path, baseWithOrigin)
  return (path === '/' && !options.withBase) ? withTrailingSlash(resolvedUrl) : fixSlashes(options.trailingSlash, resolvedUrl, options.fileExtensions)
}

const fileExtensions = [
  // Images
  'jpg',
  'jpeg',
  'png',
  'gif',
  'bmp',
  'webp',
  'svg',
  'ico',
  'heic',

  // Documents
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'txt',
  'md',
  'markdown',

  // Archives
  'zip',
  'rar',
  '7z',
  'tar',
  'gz',

  // Audio
  'mp3',
  'wav',
  'flac',
  'ogg',
  'opus',
  'm4a',
  'aac',
  'midi',
  'mid',

  // Video
  'mp4',
  'avi',
  'mkv',
  'mov',
  'wmv',
  'flv',
  'webm',

  // Web
  'html',
  'css',
  'js',
  'json',
  'xml',
  'tsx',
  'jsx',
  'ts',
  'vue',
  'svelte',
  'xsl',
  'rss',
  'atom',

  // Programming
  'php',
  'py',
  'rb',
  'java',
  'c',
  'cpp',
  'h',
  'go',

  // Data formats
  'csv',
  'tsv',
  'sql',
  'yaml',
  'yml',
  'fits',

  // 3D models
  'stl',
  'obj',
  'step',
  '3mf',

  // Geospatial data
  'kml',
  'kmz',
  'geojson',

  // Fonts
  'woff',
  'woff2',
  'ttf',
  'otf',
  'eot',

  // Executables/Binaries
  'exe',
  'msi',
  'apk',
  'ipa',
  'dmg',
  'iso',
  'bin',

  // Scripts/Config
  'bat',
  'cmd',
  'sh',
  'env',
  'htaccess',
  'conf',
  'toml',
  'ini',

  // Package formats
  'deb',
  'rpm',
  'jar',
  'war',

  // E-books
  'epub',
  'mobi',

  // Common temporary/backup files
  'log',
  'tmp',
  'bak',
  'old',
  'sav',
]

export function isPathFile(path: string): boolean
export function isPathFile(path: string, extraExtensions?: readonly string[]): boolean
export function isPathFile(path: string, extraExtensions?: readonly string[]): boolean {
  const lastSegment = path.split('/').pop()
  const extension = (lastSegment || path).match(FILE_EXT_RE)?.[0].slice(1).toLowerCase()
  if (!extension)
    return false
  if (fileExtensions.includes(extension))
    return true

  return Array.isArray(extraExtensions) && extraExtensions.some(extra =>
    typeof extra === 'string' && extra.replace(/^\./, '').toLowerCase() === extension,
  )
}

export function fixSlashes(trailingSlash: boolean | undefined, pathOrUrl: string, extraExtensions?: readonly string[]): string {
  if (NON_HIERARCHICAL_RE.test(pathOrUrl))
    return pathOrUrl
  const $url = parseURL(pathOrUrl)
  if (isPathFile($url.pathname, extraExtensions))
    return pathOrUrl
  const fixedPath = trailingSlash ? withTrailingSlash($url.pathname) : withoutTrailingSlash($url.pathname)
  // Protocol-relative URLs have a host but no scheme, so keep their leading //.
  const prefix = $url.protocol || $url.host ? `${$url.protocol || ''}//` : ''
  return `${prefix}${$url.host || ''}${fixedPath}${$url.search || ''}${$url.hash || ''}`
}

export default defineEventHandler((e) => {
  const siteConfig = getSiteConfig(e)
  return siteConfig
})

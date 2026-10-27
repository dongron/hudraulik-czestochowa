import {MetadataRoute} from 'next'
import {SITE_URL} from '@/app/lib/site'
import {sanityFetch} from '@/sanity/lib/live'
import {sitemapData} from '@/sanity/lib/queries'

/**
 * This file creates a sitemap (sitemap.xml) for the application. Learn more about sitemaps in Next.js here: https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap
 * Be sure to update the `changeFrequency` and `priority` values to match your application's content.
 */

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const allPostsAndPages = await sanityFetch({
    query: sitemapData,
  })
  const entries = allPostsAndPages?.data ?? []
  const sitemap: MetadataRoute.Sitemap = []

  // lastmod has to come from the document. A `new Date()` here would change on
  // every request, which teaches Google to ignore the field for the whole file.
  const homeUpdatedAt = entries.find(
    (entry) => entry._type === 'page' && entry.slug === 'home',
  )?._updatedAt

  sitemap.push({
    url: SITE_URL,
    ...(homeUpdatedAt ? {lastModified: homeUpdatedAt} : {}),
    priority: 1,
    changeFrequency: 'monthly',
  })

  // The services hub is the parent of every service page, so it is the second
  // most important URL on the site. Its lastmod follows the newest service.
  const serviceUpdatedAt = entries
    .filter((entry) => entry._type === 'service' && entry._updatedAt)
    .map((entry) => entry._updatedAt as string)
    .sort()
    .pop()

  sitemap.push({
    url: `${SITE_URL}/uslugi`,
    ...(serviceUpdatedAt ? {lastModified: serviceUpdatedAt} : {}),
    priority: 0.9,
    changeFrequency: 'monthly',
  })

  if (allPostsAndPages != null && allPostsAndPages.data.length != 0) {
    let priority: number
    let changeFrequency:
      | 'monthly'
      | 'always'
      | 'hourly'
      | 'daily'
      | 'weekly'
      | 'yearly'
      | 'never'
      | undefined
    let url: string

    for (const p of allPostsAndPages.data) {
      // The "home" page document is rendered at the site root, which is already listed.
      if (p._type === 'page' && p.slug === 'home') continue
      // Posts are hidden: the site has no blog (spec 007, D3).
      if (p._type === 'post') continue

      switch (p._type) {
        case 'page':
          priority = 0.8
          changeFrequency = 'monthly'
          url = `${SITE_URL}/${p.slug}`
          break
        case 'service':
          priority = 0.7
          changeFrequency = 'monthly'
          url = `${SITE_URL}/uslugi/${p.slug}`
          break
      }
      sitemap.push({
        lastModified: p._updatedAt || new Date(),
        priority,
        changeFrequency,
        url,
      })
    }
  }

  return sitemap
}

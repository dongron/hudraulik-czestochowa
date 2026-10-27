import Link from 'next/link'

import {toJsonLd} from '@/app/lib/jsonLd'
import {SITE_URL} from '@/app/lib/site'

export type BreadcrumbItem = {
  name: string
  /** Omit on the last item: the current page is not a link. */
  href?: string
}

type Props = {
  items: BreadcrumbItem[]
}

/**
 * Visible breadcrumb trail plus the matching BreadcrumbList structured data.
 * Absolute URLs are built from SITE_URL so the markup never depends on the host
 * Google happened to crawl.
 */
export default function Breadcrumbs({items}: Props) {
  if (items.length === 0) return null

  const data = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': items.map((item, index) => ({
      '@type': 'ListItem',
      'position': index + 1,
      'name': item.name,
      ...(item.href ? {item: `${SITE_URL}${item.href}`} : {}),
    })),
  }

  return (
    <>
      <nav aria-label="Ścieżka nawigacji" className="mb-6">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
          {items.map((item, index) => {
            const isLast = index === items.length - 1

            return (
              <li key={`${item.name}-${index}`} className="flex items-center gap-2">
                {index > 0 && (
                  <span aria-hidden="true" className="text-gray-400">
                    /
                  </span>
                )}
                {item.href && !isLast ? (
                  <Link href={item.href} className="transition-colors hover:text-blue-600">
                    {item.name}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? 'page' : undefined}
                    className={isLast ? 'font-medium text-gray-900' : undefined}
                  >
                    {item.name}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: toJsonLd(data)}} />
    </>
  )
}

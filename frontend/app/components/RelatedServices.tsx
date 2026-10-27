import Link from 'next/link'

import {pickRelatedServices, type ServiceSummary} from '@/app/lib/services'

type Props = {
  services: ServiceSummary[]
  currentSlug: string
}

/**
 * Cross-links from a service page into the rest of the services set. Before this
 * block every service page was a crawl dead end: its only internal links were the
 * home page and the home page section anchors.
 */
export default function RelatedServices({services, currentSlug}: Props) {
  const related = pickRelatedServices(services, currentSlug)

  if (related.length === 0) return null

  return (
    <section
      aria-labelledby="related-services-heading"
      className="mt-14 border-t border-gray-100 pt-10"
    >
      <h2 id="related-services-heading" className="text-2xl font-bold text-gray-900">
        Powiązane usługi
      </h2>
      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {related.map((service) => (
          <li key={service._id}>
            <Link
              href={`/uslugi/${service.slug}`}
              data-ga-event="navigation_click"
              data-ga-section="related-services"
              data-ga-location={service.slug}
              className="block h-full rounded-lg border border-gray-200 bg-gray-50 p-5 transition-all hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <p className="font-semibold text-gray-900">{service.name}</p>
              {service.cardDescription && (
                <p className="mt-1 text-sm text-gray-600">{service.cardDescription}</p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

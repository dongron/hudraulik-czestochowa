import type {Metadata} from 'next'
import Link from 'next/link'

import Breadcrumbs from '@/app/components/Breadcrumbs'
import {toJsonLd} from '@/app/lib/jsonLd'
import {groupServicesByCategory, type ServiceSummary} from '@/app/lib/services'
import {SITE_URL} from '@/app/lib/site'
import {sanityFetch} from '@/sanity/lib/live'
import {servicesIndexQuery} from '@/sanity/lib/queries'

export const metadata: Metadata = {
  title: 'Usługi hydrauliczne Częstochowa',
  description:
    'Naprawy, montaże i czyszczenie instalacji wodno-kanalizacyjnych w Częstochowie i okolicach. Pełna lista usług, zakres prac i sposób wyceny.',
  alternates: {canonical: '/uslugi'},
}

/**
 * Services index. Service pages used to be reachable only from the landing page,
 * which left the whole set one hop deep and gave Google no page that lists them
 * all. This hub is the parent for every /uslugi/<slug> page.
 */
export default async function ServicesIndexPage() {
  const {data} = await sanityFetch({query: servicesIndexQuery})
  const services = ((data ?? []) as ServiceSummary[]).filter((service) => Boolean(service.slug))
  const groups = groupServicesByCategory(services)

  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    'name': 'Usługi hydrauliczne Częstochowa',
    'itemListElement': services.map((service, index) => ({
      '@type': 'ListItem',
      'position': index + 1,
      'name': service.name,
      'url': `${SITE_URL}/uslugi/${service.slug}`,
    })),
  }

  return (
    <div className="container mx-auto px-4 py-12 lg:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: toJsonLd(itemList)}} />

      <div className="mx-auto max-w-3xl">
        <Breadcrumbs items={[{name: 'Strona główna', href: '/'}, {name: 'Usługi'}]} />

        <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl lg:text-5xl">
          Usługi hydrauliczne w Częstochowie
        </h1>

        <p className="mt-6 text-lg leading-relaxed text-gray-600">
          Wykonujemy naprawy, montaże i czyszczenie instalacji wodno-kanalizacyjnych w Częstochowie
          i okolicach. Wybierz usługę, żeby zobaczyć zakres prac, sposób realizacji i odpowiedzi na
          najczęstsze pytania.
        </p>
      </div>

      <div className="mx-auto mt-14 max-w-5xl space-y-12">
        {groups.map((group) => (
          <section key={group.category} aria-labelledby={`kategoria-${group.category}`}>
            <h2
              id={`kategoria-${group.category}`}
              className="border-l-4 border-blue-600 pl-3 text-2xl font-bold text-blue-700"
            >
              {group.label}
            </h2>
            <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {group.items.map((service) => (
                <li key={service._id}>
                  <Link
                    href={`/uslugi/${service.slug}`}
                    data-ga-event="navigation_click"
                    data-ga-section="uslugi-index"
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
        ))}
      </div>

      <div className="mx-auto mt-16 max-w-3xl rounded-lg bg-blue-600 px-6 py-8 text-center">
        <p className="text-lg font-semibold text-white">
          Nie wiesz, która usługa pasuje do Twojego problemu?
        </p>
        <p className="mt-2 text-blue-50">
          Opisz sytuację, a podpowiemy, co trzeba zrobić i jak wygląda wycena.
        </p>
        <Link
          href="/#kontakt"
          className="mt-5 inline-flex items-center gap-2 rounded-md bg-white px-6 py-3 text-base font-semibold text-blue-700 transition-colors hover:bg-blue-50"
        >
          Skontaktuj się
        </Link>
      </div>
    </div>
  )
}

import type {Metadata} from 'next'
import {notFound} from 'next/navigation'

import LandingAbout from '@/app/components/LandingAbout'
import LandingContact from '@/app/components/LandingContact'
import LandingHero from '@/app/components/LandingHero'
import LandingServices from '@/app/components/LandingServices'
import LandingTestimonials from '@/app/components/LandingTestimonials'
import LocalBusinessSchema from '@/app/components/LocalBusinessSchema'
import {sanityFetch} from '@/sanity/lib/live'
import {landingPageQuery, settingsQuery} from '@/sanity/lib/queries'

// Next.js normalises the canonical of "/" to the bare origin, so every other URL
// on the site is written the same way: SITE_URL without a trailing slash.
export const metadata: Metadata = {
  alternates: {canonical: '/'},
}

export default async function Page() {
  const [{data: page}, {data: settings}] = await Promise.all([
    sanityFetch({query: landingPageQuery}),
    sanityFetch({query: settingsQuery}),
  ])

  if (!page) {
    return notFound()
  }

  return (
    <>
      <LocalBusinessSchema settings={settings} />
      {page.pageBuilder?.map((block) => {
        switch (block._type) {
          case 'heroSection':
            return <LandingHero key={block._key} block={block} settings={settings} />
          case 'servicesSection':
            return <LandingServices key={block._key} block={block} />
          case 'testimonialsSection':
            return <LandingTestimonials key={block._key} block={block} settings={settings} />
          case 'aboutSection':
            return <LandingAbout key={block._key} block={block} />
          case 'contactSection':
            return <LandingContact key={block._key} block={block} settings={settings} />
          default:
            return null
        }
      })}
    </>
  )
}

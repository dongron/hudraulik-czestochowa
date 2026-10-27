import {afterEach, describe, expect, it} from 'vitest'
import {cleanup, render} from '@testing-library/react'

import RelatedServices from '@/app/components/RelatedServices'
import type {ServiceSummary} from '@/app/lib/services'

const catalogue: ServiceSummary[] = [
  {_id: '1', name: 'Naprawa kranu', slug: 'naprawa-kranu', category: 'naprawy'},
  {_id: '2', name: 'Naprawa rur', slug: 'naprawa-rur', category: 'naprawy'},
  {_id: '3', name: 'Naprawa podgrzewacza', slug: 'naprawa-podgrzewacza', category: 'naprawy'},
  {_id: '4', name: 'Montaż kranu', slug: 'montaz-kranu', category: 'montaze'},
  {_id: '5', name: 'Montaż toalety', slug: 'montaz-toalety', category: 'montaze'},
]

afterEach(cleanup)

describe('RelatedServices', () => {
  it('renders four links that exclude the current page', () => {
    const {getAllByRole} = render(
      <RelatedServices services={catalogue} currentSlug="naprawa-kranu" />,
    )

    const links = getAllByRole('link')
    expect(links).toHaveLength(4)
    expect(links.map((link) => link.getAttribute('href'))).not.toContain('/uslugi/naprawa-kranu')
  })

  it('uses the service names as anchor text so the links carry keywords', () => {
    const {getByRole} = render(<RelatedServices services={catalogue} currentSlug="naprawa-kranu" />)

    expect(getByRole('link', {name: /Naprawa rur/}).getAttribute('href')).toBe(
      '/uslugi/naprawa-rur',
    )
  })

  it('applies the analytics hooks', () => {
    const {getByRole} = render(<RelatedServices services={catalogue} currentSlug="naprawa-kranu" />)

    const link = getByRole('link', {name: /Naprawa rur/})
    expect(link.getAttribute('data-ga-event')).toBe('navigation_click')
    expect(link.getAttribute('data-ga-section')).toBe('related-services')
    expect(link.getAttribute('data-ga-location')).toBe('naprawa-rur')
  })

  it('renders nothing when there is no sibling service', () => {
    const {container} = render(
      <RelatedServices services={[catalogue[0]]} currentSlug="naprawa-kranu" />,
    )

    expect(container.innerHTML).toBe('')
  })
})

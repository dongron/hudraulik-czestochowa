import {afterEach, describe, expect, it} from 'vitest'
import {cleanup, render} from '@testing-library/react'

import Breadcrumbs from '@/app/components/Breadcrumbs'

afterEach(cleanup)

describe('Breadcrumbs', () => {
  it('links every ancestor and marks the last item as the current page', () => {
    const {getByRole, getByText} = render(
      <Breadcrumbs
        items={[
          {name: 'Strona główna', href: '/'},
          {name: 'Usługi', href: '/uslugi'},
          {name: 'Naprawa kranu'},
        ]}
      />,
    )

    expect(getByRole('link', {name: 'Strona główna'}).getAttribute('href')).toBe('/')
    expect(getByRole('link', {name: 'Usługi'}).getAttribute('href')).toBe('/uslugi')
    expect(getByText('Naprawa kranu').getAttribute('aria-current')).toBe('page')
  })

  it('publishes BreadcrumbList data with absolute URLs', () => {
    const {container} = render(
      <Breadcrumbs
        items={[
          {name: 'Strona główna', href: '/'},
          {name: 'Usługi', href: '/uslugi'},
          {name: 'Naprawa kranu'},
        ]}
      />,
    )

    const script = container.querySelector('script[type="application/ld+json"]')
    const data = JSON.parse(script?.textContent ?? 'null')

    expect(data['@type']).toBe('BreadcrumbList')
    expect(data.itemListElement).toEqual([
      {
        '@type': 'ListItem',
        'position': 1,
        'name': 'Strona główna',
        'item': 'https://hydraulik-czestochowa-24.pl/',
      },
      {
        '@type': 'ListItem',
        'position': 2,
        'name': 'Usługi',
        'item': 'https://hydraulik-czestochowa-24.pl/uslugi',
      },
      // The current page carries a name only, per Google's guidance.
      {'@type': 'ListItem', 'position': 3, 'name': 'Naprawa kranu'},
    ])
  })

  it('renders nothing for an empty trail', () => {
    const {container} = render(<Breadcrumbs items={[]} />)

    expect(container.innerHTML).toBe('')
  })
})

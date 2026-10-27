import {afterEach, describe, expect, it, vi} from 'vitest'
import {cleanup, render} from '@testing-library/react'

import ServicesIndexPage, {metadata} from '@/app/uslugi/page'

// The route imports the Sanity client config, which throws without these.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ??= 'test-project'
  process.env.NEXT_PUBLIC_SANITY_DATASET ??= 'test'
})

const {sanityFetch} = vi.hoisted(() => ({sanityFetch: vi.fn()}))

vi.mock('@/sanity/lib/live', () => ({sanityFetch}))

const catalogue = [
  {
    _id: '1',
    name: 'Naprawa kranu',
    slug: 'naprawa-kranu',
    category: 'naprawy',
    cardDescription: 'Cieknący kran? Naprawiamy szybko.',
  },
  {
    _id: '2',
    name: 'Montaż kranu',
    slug: 'montaz-kranu',
    category: 'montaze',
    cardDescription: null,
  },
  {
    _id: '3',
    name: 'Czyszczenie kanalizacji',
    slug: 'czyszczenie-kanalizacji',
    category: 'czyszczenie',
    cardDescription: null,
  },
]

const renderPage = async () => {
  sanityFetch.mockResolvedValue({data: catalogue})
  return render(await ServicesIndexPage())
}

afterEach(cleanup)

describe('services hub metadata', () => {
  it('declares /uslugi as canonical', () => {
    expect(metadata.alternates?.canonical).toBe('/uslugi')
  })

  it('has a Częstochowa title and a description', () => {
    expect(metadata.title).toBe('Usługi hydrauliczne Częstochowa')
    expect(String(metadata.description)).toContain('Częstochowie')
  })
})

describe('services hub content', () => {
  it('links every service from the hub', async () => {
    const {getByRole} = await renderPage()

    expect(getByRole('link', {name: /Naprawa kranu/}).getAttribute('href')).toBe(
      '/uslugi/naprawa-kranu',
    )
    expect(getByRole('link', {name: /Montaż kranu/}).getAttribute('href')).toBe(
      '/uslugi/montaz-kranu',
    )
  })

  it('groups services under category headings', async () => {
    const {getByRole} = await renderPage()

    expect(getByRole('heading', {name: 'Naprawy', level: 2})).toBeTruthy()
    expect(getByRole('heading', {name: 'Montaże', level: 2})).toBeTruthy()
    expect(getByRole('heading', {name: 'Czyszczenie', level: 2})).toBeTruthy()
  })

  it('publishes an ItemList with absolute service URLs', async () => {
    const {container} = await renderPage()

    const script = container.querySelector('script[type="application/ld+json"]')
    const data = JSON.parse(script?.textContent ?? 'null')

    expect(data['@type']).toBe('ItemList')
    expect(data.itemListElement[0]).toEqual({
      '@type': 'ListItem',
      'position': 1,
      'name': 'Naprawa kranu',
      'url': 'https://hydraulik-czestochowa-24.pl/uslugi/naprawa-kranu',
    })
  })

  it('drops services without a slug instead of linking to /uslugi/null', async () => {
    sanityFetch.mockResolvedValue({
      data: [{_id: '1', name: 'Bez sluga', slug: null, category: 'naprawy'}],
    })

    const {queryByRole, container} = render(await ServicesIndexPage())

    expect(queryByRole('link', {name: /Bez sluga/})).toBeNull()
    expect(container.querySelector('a[href="/uslugi/null"]')).toBeNull()
  })
})

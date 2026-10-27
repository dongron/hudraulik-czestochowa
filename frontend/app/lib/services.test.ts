import {describe, expect, it} from 'vitest'

import {groupServicesByCategory, pickRelatedServices, type ServiceSummary} from '@/app/lib/services'

const service = (
  slug: string,
  category: ServiceSummary['category'],
  name = slug,
): ServiceSummary => ({_id: slug, name, slug, category})

const catalogue: ServiceSummary[] = [
  service('naprawa-kranu', 'naprawy'),
  service('naprawa-rur', 'naprawy'),
  service('naprawa-podgrzewacza', 'naprawy'),
  service('montaz-kranu', 'montaze'),
  service('montaz-toalety', 'montaze'),
  service('czyszczenie-kanalizacji', 'czyszczenie'),
]

describe('groupServicesByCategory', () => {
  it('groups in the order naprawy, montaze, czyszczenie', () => {
    const groups = groupServicesByCategory(catalogue)

    expect(groups.map((group) => group.category)).toEqual(['naprawy', 'montaze', 'czyszczenie'])
    expect(groups.map((group) => group.label)).toEqual(['Naprawy', 'Montaże', 'Czyszczenie'])
  })

  it('omits categories with no services', () => {
    const groups = groupServicesByCategory([service('naprawa-kranu', 'naprawy')])

    expect(groups).toHaveLength(1)
    expect(groups[0].category).toBe('naprawy')
  })

  it('keeps the incoming order inside a category', () => {
    const groups = groupServicesByCategory(catalogue)

    expect(groups[0].items.map((item) => item.slug)).toEqual([
      'naprawa-kranu',
      'naprawa-rur',
      'naprawa-podgrzewacza',
    ])
  })
})

describe('pickRelatedServices', () => {
  it('never links the current page and caps the block at four', () => {
    const related = pickRelatedServices(catalogue, 'naprawa-kranu')

    expect(related).toHaveLength(4)
    expect(related.map((item) => item.slug)).not.toContain('naprawa-kranu')
  })

  it('puts two same-category services first, then other categories', () => {
    const related = pickRelatedServices(catalogue, 'naprawa-kranu')

    expect(related.slice(0, 2).map((item) => item.slug)).toEqual([
      'naprawa-rur',
      'naprawa-podgrzewacza',
    ])
    expect(related.slice(2).map((item) => item.category)).toEqual(['montaze', 'montaze'])
  })

  it('fills from other categories when the same category is nearly empty', () => {
    const thin = [service('naprawa-kranu', 'naprawy'), service('montaz-kranu', 'montaze')]

    const related = pickRelatedServices(thin, 'naprawa-kranu')

    expect(related.map((item) => item.slug)).toEqual(['montaz-kranu'])
  })

  it('returns nothing when the service is the only one', () => {
    expect(pickRelatedServices([service('naprawa-kranu', 'naprawy')], 'naprawa-kranu')).toEqual([])
  })

  it('falls back to the whole catalogue when the current slug is unknown', () => {
    const related = pickRelatedServices(catalogue.slice(0, 2), 'nie-ma-takiej')

    expect(related).toHaveLength(2)
  })
})

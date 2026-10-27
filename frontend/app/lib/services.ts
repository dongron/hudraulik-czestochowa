/**
 * Service listing helpers shared by the services hub (/uslugi), the landing
 * services section and the related-services block on service pages. Keeping the
 * category order and labels in one place stops the three lists from drifting.
 */

export type ServiceCategory = 'naprawy' | 'montaze' | 'czyszczenie'

export type ServiceSummary = {
  _id: string
  name: string
  slug: string
  category?: ServiceCategory | null
  cardDescription?: string | null
}

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  naprawy: 'Naprawy',
  montaze: 'Montaże',
  czyszczenie: 'Czyszczenie',
}

export const CATEGORY_ORDER: ServiceCategory[] = ['naprawy', 'montaze', 'czyszczenie']

/** How many same-category links a service page shows before cross-category ones. */
const SAME_CATEGORY_LIMIT = 2

/** Total related links per service page. */
export const RELATED_SERVICES_LIMIT = 4

export function groupServicesByCategory<T extends {category?: ServiceCategory | null}>(
  services: T[],
): Array<{category: ServiceCategory; label: string; items: T[]}> {
  return CATEGORY_ORDER.map((category) => ({
    category,
    label: CATEGORY_LABELS[category],
    items: services.filter((service) => service.category === category),
  })).filter((group) => group.items.length > 0)
}

/**
 * Pick the services linked from a service page. Two from the same category come
 * first because that is where a visitor is most likely to go next, then two from
 * other categories, then anything left over. A page that only has a couple of
 * siblings still fills the block.
 */
export function pickRelatedServices<T extends {slug: string; category?: ServiceCategory | null}>(
  services: T[],
  currentSlug: string,
  limit: number = RELATED_SERVICES_LIMIT,
): T[] {
  const current = services.find((service) => service.slug === currentSlug)
  const others = services.filter((service) => service.slug !== currentSlug)

  const sameCategory = others.filter(
    (service) => current?.category != null && service.category === current.category,
  )
  const otherCategories = others.filter(
    (service) => current?.category == null || service.category !== current.category,
  )

  const picked = [
    ...sameCategory.slice(0, SAME_CATEGORY_LIMIT),
    ...otherCategories.slice(0, limit - Math.min(sameCategory.length, SAME_CATEGORY_LIMIT)),
  ]

  const pickedSlugs = new Set(picked.map((service) => service.slug))
  for (const service of others) {
    if (picked.length >= limit) break
    if (pickedSlugs.has(service.slug)) continue
    picked.push(service)
    pickedSlugs.add(service.slug)
  }

  return picked.slice(0, limit)
}

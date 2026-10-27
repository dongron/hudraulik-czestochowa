/**
 * Serialise structured data for a <script type="application/ld+json"> tag.
 *
 * JSON.stringify does not escape "<", so a CMS value containing "</script>"
 * could break out of the tag. The escaped form "\u003c" parses back to "<".
 */
export function toJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

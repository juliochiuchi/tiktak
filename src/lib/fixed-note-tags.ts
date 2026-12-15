// Utilitarios para as hashtags das notas fixas.
// As tags sao sempre normalizadas para terem um unico "#" no inicio.

export function normalizeTag(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#+/, "").replace(/\s+/g, "")
  if (!cleaned) return null
  return `#${cleaned}`
}

export function parseTags(value: string): string[] {
  if (!value) return []
  const tokens = value.split(/[\s,]+/)
  const tags: string[] = []
  const seen = new Set<string>()

  for (const token of tokens) {
    const tag = normalizeTag(token)
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    tags.push(tag)
  }

  return tags
}

export function formatTags(tags: string[]): string {
  return tags.join(", ")
}

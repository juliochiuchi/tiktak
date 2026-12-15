import type { FixedNote } from "@/lib/time-tracking"

const BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "LI",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "PRE",
])

// O nome da nota é o texto do primeiro parágrafo (primeiro bloco com conteúdo).
export function getFixedNoteName(content: string) {
  if (!content || typeof window === "undefined") return ""
  const doc = new DOMParser().parseFromString(content, "text/html")

  function findFirstText(node: Node): string | null {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? "").replace(/\s+/g, " ").trim()
      return text || null
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null
    const element = node as Element
    if (element.tagName === "BR") return null

    const hasBlockChild = Array.from(element.children).some((child) =>
      BLOCK_TAGS.has(child.tagName)
    )
    if (BLOCK_TAGS.has(element.tagName) && !hasBlockChild) {
      const text = (element.textContent ?? "").replace(/\s+/g, " ").trim()
      return text || null
    }

    for (const child of Array.from(element.childNodes)) {
      const found = findFirstText(child)
      if (found) return found
    }
    return null
  }

  for (const child of Array.from(doc.body.childNodes)) {
    const found = findFirstText(child)
    if (found) return found
  }
  return ""
}

// Busca por nome (no primeiro parágrafo) e por hashtag, equivalente ao LIKE do banco.
export function matchesFixedNoteFilters(
  note: FixedNote,
  nameQuery: string,
  tagQuery: string
) {
  if (nameQuery && !getFixedNoteName(note.content).toLowerCase().includes(nameQuery)) {
    return false
  }
  if (tagQuery && !note.hashtags.toLowerCase().includes(tagQuery)) {
    return false
  }
  return true
}

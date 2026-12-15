import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function sanitizeHtml(html: string) {
  if (!html || typeof window === "undefined") return html ?? ""
  const doc = new DOMParser().parseFromString(html, "text/html")
  doc
    .querySelectorAll("script, style, iframe, object, embed")
    .forEach((node) => node.remove())
  doc.body.querySelectorAll("*").forEach((node) => {
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.name.toLowerCase()
      const value = attribute.value.toLowerCase()
      if (name.startsWith("on")) node.removeAttribute(attribute.name)
      if ((name === "href" || name === "src") && value.startsWith("javascript:")) {
        node.removeAttribute(attribute.name)
      }
    }
  })
  return doc.body.innerHTML
}

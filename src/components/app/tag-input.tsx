import * as React from "react"
import { X } from "lucide-react"

import { normalizeTag } from "@/lib/fixed-note-tags"
import { cn } from "@/lib/utils"

type TagInputProps = {
  value: string[]
  onChange: (tags: string[]) => void
  placeholder?: string
  id?: string
  className?: string
}

// Campo de hashtags: digite a tag e finalize com virgula, espaco ou Enter.
export function TagInput({ value, onChange, placeholder, id, className }: TagInputProps) {
  const [draft, setDraft] = React.useState("")
  const inputRef = React.useRef<HTMLInputElement>(null)

  const commit = React.useCallback(
    (raw: string) => {
      const tag = normalizeTag(raw)
      setDraft("")
      if (!tag) return
      if (value.some((item) => item.toLowerCase() === tag.toLowerCase())) return
      onChange([...value, tag])
    },
    [onChange, value]
  )

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault()
      commit(draft)
      return
    }
    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault()
      commit(draft)
      return
    }
    if (event.key === "Backspace" && draft === "" && value.length > 0) {
      event.preventDefault()
      onChange(value.slice(0, -1))
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text")
    if (!/[\s,]/.test(text)) return
    event.preventDefault()
    const tokens = text.split(/[\s,]+/).filter(Boolean)
    const next = [...value]
    for (const token of tokens) {
      const tag = normalizeTag(token)
      if (!tag) continue
      if (next.some((item) => item.toLowerCase() === tag.toLowerCase())) continue
      next.push(tag)
    }
    onChange(next)
  }

  return (
    <div
      data-slot="tag-input"
      onClick={() => inputRef.current?.focus()}
      className={cn(
        "flex min-h-11 w-full flex-wrap items-center gap-1.5 rounded-2xl border border-input bg-background px-3 py-2 text-sm shadow-sm transition-colors focus-within:ring-3 focus-within:ring-ring/40",
        className
      )}
    >
      {value.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
        >
          {tag}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onChange(value.filter((item) => item !== tag))
            }}
            aria-label={`Remover ${tag}`}
            className="grid size-3.5 place-items-center rounded-full text-primary/70 transition-colors hover:bg-primary/20 hover:text-primary"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}

      <input
        ref={inputRef}
        id={id}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => commit(draft)}
        onPaste={handlePaste}
        placeholder={value.length === 0 ? placeholder : ""}
        className="min-w-24 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
      />
    </div>
  )
}

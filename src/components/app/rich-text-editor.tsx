import * as React from "react"
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

const BLOCK_OPTIONS = [
  { value: "p", label: "Parágrafo" },
  { value: "h1", label: "Título 1" },
  { value: "h2", label: "Título 2" },
  { value: "h3", label: "Título 3" },
  { value: "blockquote", label: "Citação" },
] as const

const FONT_SIZE_OPTIONS = [
  { value: "0.875rem", label: "Pequeno" },
  { value: "1rem", label: "Normal" },
  { value: "1.125rem", label: "Médio" },
  { value: "1.375rem", label: "Grande" },
  { value: "1.75rem", label: "Enorme" },
] as const

const HIGHLIGHT_COLOR = "#fde68a"

type ToolbarButtonProps = {
  label: string
  active?: boolean
  onClick: () => void
  children: React.ReactNode
}

function ToolbarButton({ label, active, onClick, children }: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className={cn(
        "rounded-lg text-muted-foreground hover:text-foreground",
        active && "bg-muted text-foreground"
      )}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}

type RichTextEditorProps = {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  className?: string
  ref?: React.Ref<HTMLDivElement>
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  className,
  ref,
}: RichTextEditorProps) {
  const editorRef = React.useRef<HTMLDivElement | null>(null)
  const savedRangeRef = React.useRef<Range | null>(null)
  const [activeFormats, setActiveFormats] = React.useState<Record<string, boolean>>({})
  const [blockValue, setBlockValue] = React.useState("p")
  const [fontSizeValue, setFontSizeValue] = React.useState("1rem")

  React.useEffect(() => {
    if (!ref) return
    if (typeof ref === "function") {
      ref(editorRef.current)
      return
    }
    ;(ref as { current: HTMLDivElement | null }).current = editorRef.current
  }, [ref])

  React.useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    if (editor.innerHTML !== value) {
      editor.innerHTML = value
    }
  }, [value])

  const emitChange = React.useCallback(() => {
    const editor = editorRef.current
    if (!editor) return
    onChange(editor.innerHTML)
  }, [onChange])

  const saveSelection = React.useCallback(() => {
    const editor = editorRef.current
    const selection = window.getSelection()
    if (!editor || !selection || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    if (editor.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange()
    }
  }, [])

  const restoreSelection = React.useCallback(() => {
    const range = savedRangeRef.current
    const selection = window.getSelection()
    if (!range || !selection) return
    selection.removeAllRanges()
    selection.addRange(range)
  }, [])

  const syncActiveFormats = React.useCallback(() => {
    const isActive = (command: string) => {
      try {
        return document.queryCommandState(command)
      } catch {
        return false
      }
    }

    setActiveFormats({
      bold: isActive("bold"),
      italic: isActive("italic"),
      underline: isActive("underline"),
      strikeThrough: isActive("strikeThrough"),
      insertUnorderedList: isActive("insertUnorderedList"),
      insertOrderedList: isActive("insertOrderedList"),
      justifyLeft: isActive("justifyLeft"),
      justifyCenter: isActive("justifyCenter"),
      justifyRight: isActive("justifyRight"),
    })

    try {
      const block = (document.queryCommandValue("formatBlock") || "").replace(/[<>]/g, "")
      const normalized = block.toLowerCase()
      setBlockValue(
        BLOCK_OPTIONS.some((option) => option.value === normalized) ? normalized : "p"
      )
    } catch {
      setBlockValue("p")
    }
  }, [])

  React.useEffect(() => {
    const handleSelectionChange = () => {
      const editor = editorRef.current
      const selection = window.getSelection()
      if (!editor || !selection || selection.rangeCount === 0) return
      if (!editor.contains(selection.anchorNode)) return
      saveSelection()
      syncActiveFormats()
    }

    document.addEventListener("selectionchange", handleSelectionChange)
    return () => document.removeEventListener("selectionchange", handleSelectionChange)
  }, [saveSelection, syncActiveFormats])

  const handleEditorChange = React.useCallback(() => {
    saveSelection()
    emitChange()
    syncActiveFormats()
  }, [emitChange, saveSelection, syncActiveFormats])

  const runCommand = React.useCallback(
    (command: string, commandValue?: string) => {
      const editor = editorRef.current
      if (!editor) return
      editor.focus()
      restoreSelection()
      document.execCommand(command, false, commandValue)
      saveSelection()
      emitChange()
      syncActiveFormats()
    },
    [emitChange, restoreSelection, saveSelection, syncActiveFormats]
  )

  const applyFontSize = React.useCallback(
    (size: string) => {
      const editor = editorRef.current
      if (!editor) return
      setFontSizeValue(size)
      editor.focus()
      restoreSelection()
      document.execCommand("fontSize", false, "7")
      editor.querySelectorAll('font[size="7"]').forEach((node) => {
        const span = document.createElement("span")
        span.style.fontSize = size
        while (node.firstChild) span.appendChild(node.firstChild)
        node.replaceWith(span)
      })
      saveSelection()
      emitChange()
    },
    [emitChange, restoreSelection, saveSelection]
  )

  const applyBlock = React.useCallback(
    (block: string) => {
      setBlockValue(block)
      runCommand("formatBlock", `<${block}>`)
    },
    [runCommand]
  )

  const handlePaste = React.useCallback(
    (event: React.ClipboardEvent<HTMLDivElement>) => {
      event.preventDefault()
      const text = event.clipboardData.getData("text/plain")
      document.execCommand("insertText", false, text)
      handleEditorChange()
    },
    [handleEditorChange]
  )

  const isEmpty = !value || value === "<br>" || value === "<p></p>"

  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-background shadow-sm",
        className
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border/60 bg-muted/30 p-2">
        <ToolbarButton label="Desfazer" onClick={() => runCommand("undo")}>
          <Undo2 className="size-4" />
        </ToolbarButton>
        <ToolbarButton label="Refazer" onClick={() => runCommand("redo")}>
          <Redo2 className="size-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <Select.Root value={blockValue} onValueChange={applyBlock}>
          <SelectTrigger
            className="h-8 w-[8.75rem] rounded-lg text-xs"
            aria-label="Estilo do texto"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BLOCK_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select.Root>

        <Select.Root value={fontSizeValue} onValueChange={applyFontSize}>
          <SelectTrigger
            className="h-8 w-[7.5rem] rounded-lg text-xs"
            aria-label="Tamanho da fonte"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FONT_SIZE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select.Root>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton
          label="Negrito"
          active={activeFormats.bold}
          onClick={() => runCommand("bold")}
        >
          <Bold className="size-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Itálico"
          active={activeFormats.italic}
          onClick={() => runCommand("italic")}
        >
          <Italic className="size-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Sublinhado"
          active={activeFormats.underline}
          onClick={() => runCommand("underline")}
        >
          <Underline className="size-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Riscado"
          active={activeFormats.strikeThrough}
          onClick={() => runCommand("strikeThrough")}
        >
          <Strikethrough className="size-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton
          label="Lista com marcadores"
          active={activeFormats.insertUnorderedList}
          onClick={() => runCommand("insertUnorderedList")}
        >
          <List className="size-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Lista numerada"
          active={activeFormats.insertOrderedList}
          onClick={() => runCommand("insertOrderedList")}
        >
          <ListOrdered className="size-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton
          label="Alinhar à esquerda"
          active={activeFormats.justifyLeft}
          onClick={() => runCommand("justifyLeft")}
        >
          <AlignLeft className="size-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Centralizar"
          active={activeFormats.justifyCenter}
          onClick={() => runCommand("justifyCenter")}
        >
          <AlignCenter className="size-4" />
        </ToolbarButton>
        <ToolbarButton
          label="Alinhar à direita"
          active={activeFormats.justifyRight}
          onClick={() => runCommand("justifyRight")}
        >
          <AlignRight className="size-4" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-5" />

        <ToolbarButton label="Marca-texto" onClick={() => runCommand("hiliteColor", HIGHLIGHT_COLOR)}>
          <Highlighter className="size-4" />
        </ToolbarButton>
        <ToolbarButton label="Limpar formatação" onClick={() => runCommand("removeFormat")}>
          <RemoveFormatting className="size-4" />
        </ToolbarButton>
      </div>

      <div className="relative min-h-0 flex-1">
        {isEmpty ? (
          <span className="pointer-events-none absolute left-4 top-3 text-sm text-muted-foreground">
            {placeholder}
          </span>
        ) : null}
        <div
          ref={editorRef}
          role="textbox"
          aria-label="Anotação"
          aria-multiline="true"
          contentEditable
          suppressContentEditableWarning
          onInput={handleEditorChange}
          onKeyUp={handleEditorChange}
          onMouseUp={saveSelection}
          onBlur={saveSelection}
          onPaste={handlePaste}
          className={cn(
            "h-full w-full overflow-y-auto px-4 py-3 text-sm leading-relaxed outline-none",
            "[&_h1]:mt-3 [&_h1]:mb-1 [&_h1]:text-2xl [&_h1]:font-semibold",
            "[&_h2]:mt-3 [&_h2]:mb-1 [&_h2]:text-xl [&_h2]:font-semibold",
            "[&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:text-lg [&_h3]:font-semibold",
            "[&_p]:my-1.5 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5",
            "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_blockquote]:italic",
            "[&_a]:text-primary [&_a]:underline",
            "[&>*:first-child]:mt-0"
          )}
        />
      </div>
    </div>
  )
}

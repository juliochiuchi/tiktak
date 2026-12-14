import * as React from "react"
import { Save, X } from "lucide-react"

import { RichTextEditor } from "@/components/app/rich-text-editor"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"

function sanitizeHtml(html: string) {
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

type NoteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  icon: React.ReactNode
  placeholder: string
  content?: string
  isLoading?: boolean
  onSave: (content: string) => Promise<void>
}

export function NoteDialog({
  open,
  onOpenChange,
  title,
  description,
  icon,
  placeholder,
  content,
  isLoading = false,
  onSave,
}: NoteDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[min(88dvh,42rem)] w-[calc(100vw-2.5rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[42rem]"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        {isLoading ? (
          <NoteSkeleton title={title} description={description} />
        ) : (
          <NoteEditor
            title={title}
            description={description}
            icon={icon}
            placeholder={placeholder}
            content={content}
            onSave={onSave}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog.Root>
  )
}

type NoteEditorProps = {
  title: string
  description: string
  icon: React.ReactNode
  placeholder: string
  content?: string
  onSave: (content: string) => Promise<void>
  onClose: () => void
}

function NoteEditor({
  title,
  description,
  icon,
  placeholder,
  content,
  onSave,
  onClose,
}: NoteEditorProps) {
  const { toast } = useToast()
  const editorRef = React.useRef<HTMLDivElement>(null)
  const [initialContent] = React.useState(() => sanitizeHtml(content ?? ""))
  const [value, setValue] = React.useState(initialContent)
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    editorRef.current?.focus()
  }, [])

  const isDirty = value !== initialContent

  async function handleSave() {
    setIsSaving(true)
    try {
      await onSave(value)
      toast({
        title: "Sucesso!",
        description: "Anotação salva.",
        variant: "success",
      })
      onClose()
    } catch {
      toast({
        title: "Não foi possível salvar",
        description: "Tente novamente.",
        variant: "error",
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <div className="flex shrink-0 items-start gap-3 border-b border-border/60 p-5 sm:p-6">
        <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          {icon}
        </div>
        <DialogHeader className="min-w-0 flex-1 gap-1">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
      </div>

      <div className="flex min-h-0 flex-1 flex-col p-5 sm:p-6">
        <RichTextEditor
          ref={editorRef}
          value={value}
          onChange={setValue}
          placeholder={placeholder}
          className="min-h-0 flex-1"
        />
      </div>

      <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <span className="text-xs text-muted-foreground">
          {isDirty ? "Alterações não salvas" : "Tudo salvo"}
        </span>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-2xl px-4"
            onClick={onClose}
            disabled={isSaving}
          >
            <X className="size-4" />
            Cancelar
          </Button>
          <Button
            type="button"
            className="h-10 rounded-2xl px-5"
            onClick={() => void handleSave()}
            disabled={!isDirty || isSaving}
          >
            <Save className="size-4" />
            Salvar
          </Button>
        </div>
      </div>
    </>
  )
}

function NoteSkeleton({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <>
      <DialogTitle className="sr-only">{title}</DialogTitle>
      <DialogDescription className="sr-only">{description}</DialogDescription>

      <div className="flex shrink-0 items-start gap-3 border-b border-border/60 p-5 sm:p-6">
        <div className="size-10 shrink-0 animate-pulse rounded-2xl bg-muted" />
        <div className="min-w-0 flex-1 space-y-2 py-0.5">
          <div className="h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="h-3 w-56 animate-pulse rounded bg-muted" />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col p-5 sm:p-6">
        <div className="flex h-full flex-col gap-3 rounded-2xl border border-border/70 p-4">
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 p-4 sm:p-5">
        <div className="h-10 w-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-10 w-28 animate-pulse rounded-2xl bg-muted" />
      </div>
    </>
  )
}

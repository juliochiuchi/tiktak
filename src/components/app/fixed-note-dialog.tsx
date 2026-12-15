import * as React from "react"
import { Hash, Pin, Plus, Save, Trash2, X } from "lucide-react"

import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { RichTextEditor } from "@/components/app/rich-text-editor"
import { TagInput } from "@/components/app/tag-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useFixedNotes } from "@/hooks/use-fixed-note"
import { useToast } from "@/hooks/use-toast"
import { formatTags, parseTags } from "@/lib/fixed-note-tags"
import type { FixedNote } from "@/lib/time-tracking"
import { sanitizeHtml } from "@/lib/utils"

const NO_FOLDER = "__none__"

type FixedNoteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  note?: FixedNote | null
  isLoading?: boolean
}

export function FixedNoteDialog({
  open,
  onOpenChange,
  note,
  isLoading = false,
}: FixedNoteDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[min(88dvh,44rem)] w-[calc(100vw-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[44rem]"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        {isLoading ? (
          <FixedNoteSkeleton isEditing={Boolean(note)} />
        ) : (
          <FixedNoteForm note={note ?? null} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog.Root>
  )
}

type FixedNoteFormProps = {
  note: FixedNote | null
  onClose: () => void
}

function FixedNoteForm({ note, onClose }: FixedNoteFormProps) {
  const { folders, createFolder, createNote, updateNote, deleteNote } = useFixedNotes()
  const { toast } = useToast()
  const editorRef = React.useRef<HTMLDivElement>(null)

  const isEditing = Boolean(note)
  const [folderValue, setFolderValue] = React.useState(note?.folderId ?? NO_FOLDER)
  const [tags, setTags] = React.useState<string[]>(() => parseTags(note?.hashtags ?? ""))
  const [initialHashtags] = React.useState(() => formatTags(parseTags(note?.hashtags ?? "")))
  const [initialContent] = React.useState(() => sanitizeHtml(note?.content ?? ""))
  const [content, setContent] = React.useState(initialContent)
  const [isCreatingFolder, setIsCreatingFolder] = React.useState(false)
  const [newFolderName, setNewFolderName] = React.useState("")
  const [isSavingFolder, setIsSavingFolder] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    editorRef.current?.focus()
  }, [])

  const hashtagsValue = formatTags(tags)
  const isDirty = isEditing
    ? content !== initialContent ||
      hashtagsValue !== initialHashtags ||
      folderValue !== (note?.folderId ?? NO_FOLDER)
    : Boolean(content.trim()) || tags.length > 0 || folderValue !== NO_FOLDER

  async function handleCreateFolder() {
    const normalizedName = newFolderName.trim()
    if (!normalizedName) {
      toast({
        title: "Informe o nome da pasta",
        description: "Digite um nome para criar a pasta.",
        variant: "error",
      })
      return
    }

    setIsSavingFolder(true)
    try {
      const saved = await createFolder(normalizedName)
      setFolderValue(saved.id)
      setNewFolderName("")
      setIsCreatingFolder(false)
      toast({
        title: "Sucesso!",
        description: `Pasta "${saved.name}" foi criada.`,
        variant: "success",
      })
    } catch {
      toast({
        title: "Não foi possível criar a pasta",
        description: "Tente novamente.",
        variant: "error",
      })
    } finally {
      setIsSavingFolder(false)
    }
  }

  async function handleSave() {
    const folderId = folderValue === NO_FOLDER ? null : folderValue
    setIsSaving(true)
    try {
      if (isEditing && note) {
        await updateNote(note.id, {
          folderId,
          hashtags: hashtagsValue,
          content: sanitizeHtml(content),
        })
        toast({
          title: "Sucesso!",
          description: "Nota atualizada.",
          variant: "success",
        })
      } else {
        await createNote({
          folderId,
          hashtags: hashtagsValue,
          content: sanitizeHtml(content),
        })
        toast({
          title: "Sucesso!",
          description: "Nota criada.",
          variant: "success",
        })
      }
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

  async function handleDelete() {
    if (!note) return
    try {
      await deleteNote(note.id)
      toast({
        title: "Sucesso!",
        description: "Nota excluída.",
        variant: "success",
      })
      onClose()
    } catch {
      toast({
        title: "Não foi possível excluir",
        description: "Tente novamente.",
        variant: "error",
      })
    }
  }

  const statusText = isEditing
    ? isDirty
      ? "Alterações não salvas"
      : "Tudo salvo"
    : "Preencha os campos para criar"

  return (
    <>
      <div className="flex shrink-0 items-start gap-3 border-b border-border/60 p-5 sm:p-6">
        <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Pin className="size-5" />
        </div>
        <DialogHeader className="min-w-0 flex-1 gap-1">
          <DialogTitle>{isEditing ? "Nota fixa" : "Nova nota fixa"}</DialogTitle>
          <DialogDescription>
            Sempre disponível, independente do dia ou da data
          </DialogDescription>
        </DialogHeader>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:p-6">
        <div className="space-y-3">
          <label className="text-sm font-medium">Pasta</label>
          <Select.Root value={folderValue} onValueChange={setFolderValue}>
            <SelectTrigger className="h-11 rounded-2xl">
              <SelectValue placeholder="Selecione uma pasta" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_FOLDER}>Sem pasta</SelectItem>
              {folders.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select.Root>

          <div className="space-y-3 rounded-2xl border border-dashed border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm text-muted-foreground">
                Não encontrou a pasta?
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreatingFolder((current) => !current)}
              >
                <Plus className="size-4" />
                {isCreatingFolder ? "Cancelar" : "Criar pasta"}
              </Button>
            </div>

            {isCreatingFolder ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <Input
                  value={newFolderName}
                  onChange={(event) => setNewFolderName(event.target.value)}
                  placeholder="Nome da pasta"
                  className="h-11 rounded-2xl"
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return
                    event.preventDefault()
                    void handleCreateFolder()
                  }}
                />
                <Button
                  type="button"
                  className="h-11 rounded-2xl px-5"
                  onClick={() => void handleCreateFolder()}
                  disabled={isSavingFolder}
                >
                  Salvar
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="fixed-note-hashtags" className="flex items-center gap-1.5 text-sm font-medium">
            <Hash className="size-3.5 text-muted-foreground" />
            Hashtags
          </label>
          <TagInput
            id="fixed-note-hashtags"
            value={tags}
            onChange={setTags}
            placeholder="#trabalho, #ideias"
          />
          <p className="text-xs text-muted-foreground">
            Comece com # e finalize com vírgula, espaço ou Enter.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Nota</label>
          <div className="h-64">
            <RichTextEditor
              ref={editorRef}
              value={content}
              onChange={setContent}
              placeholder="Escreva sua nota fixa..."
            />
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center justify-between gap-3 sm:justify-start">
          {isEditing ? (
            <ConfirmDialog
              title="Excluir nota?"
              description="Essa ação não pode ser desfeita."
              confirmLabel="Excluir"
              onConfirm={() => void handleDelete()}
            >
              <Button
                type="button"
                variant="ghost"
                className="h-10 rounded-2xl px-3 text-destructive hover:text-destructive"
                disabled={isSaving}
              >
                <Trash2 className="size-4" />
                Excluir
              </Button>
            </ConfirmDialog>
          ) : null}
          <span className="text-xs text-muted-foreground">{statusText}</span>
        </div>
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
            {isEditing ? <Save className="size-4" /> : <Plus className="size-4" />}
            {isEditing ? "Salvar" : "Criar"}
          </Button>
        </div>
      </div>
    </>
  )
}

function FixedNoteSkeleton({ isEditing }: { isEditing: boolean }) {
  return (
    <>
      <DialogTitle className="sr-only">
        {isEditing ? "Nota fixa" : "Nova nota fixa"}
      </DialogTitle>
      <DialogDescription className="sr-only">
        Sempre disponível, independente do dia ou da data
      </DialogDescription>

      <div className="flex shrink-0 items-start gap-3 border-b border-border/60 p-5 sm:p-6">
        <div className="size-10 shrink-0 animate-pulse rounded-2xl bg-muted" />
        <div className="min-w-0 flex-1 space-y-2 py-0.5">
          <div className="h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="h-3 w-56 animate-pulse rounded bg-muted" />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-5 sm:p-6">
        <div className="h-11 animate-pulse rounded-2xl bg-muted" />
        <div className="h-11 animate-pulse rounded-2xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 p-4 sm:p-5">
        <div className="h-10 w-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-10 w-28 animate-pulse rounded-2xl bg-muted" />
      </div>
    </>
  )
}

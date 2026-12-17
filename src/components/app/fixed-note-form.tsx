import * as React from "react"
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  Hash,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react"

import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { RichTextEditor } from "@/components/app/rich-text-editor"
import { TagInput } from "@/components/app/tag-input"
import { Button } from "@/components/ui/button"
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
import { getFixedNoteName } from "@/lib/fixed-note"
import type { FixedNote } from "@/lib/time-tracking"
import { cn, sanitizeHtml } from "@/lib/utils"

const NO_FOLDER = "__none__"

type FixedNoteFormProps = {
  note: FixedNote | null
  onClose: () => void
  onSaved?: (note: FixedNote) => void
  onDeleted?: () => void
}

export function FixedNoteForm({
  note,
  onClose,
  onSaved,
  onDeleted,
}: FixedNoteFormProps) {
  const { folders, createFolder, createNote, updateNote, deleteNote } = useFixedNotes()
  const { toast } = useToast()
  const editorRef = React.useRef<HTMLDivElement>(null)

  const [currentNote, setCurrentNote] = React.useState<FixedNote | null>(note)
  const isEditing = Boolean(currentNote)

  const [folderValue, setFolderValue] = React.useState(note?.folderId ?? NO_FOLDER)
  const [tags, setTags] = React.useState<string[]>(() => parseTags(note?.hashtags ?? ""))
  const [initialHashtags, setInitialHashtags] = React.useState(() =>
    formatTags(parseTags(note?.hashtags ?? ""))
  )
  const [initialContent, setInitialContent] = React.useState(() =>
    sanitizeHtml(note?.content ?? "")
  )
  const [content, setContent] = React.useState(initialContent)
  const [detailsOpen, setDetailsOpen] = React.useState(false)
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
      folderValue !== (currentNote?.folderId ?? NO_FOLDER)
    : Boolean(content.trim()) || tags.length > 0 || folderValue !== NO_FOLDER

  const folderLabel =
    folderValue === NO_FOLDER
      ? "Sem pasta"
      : folders.find((folder) => folder.id === folderValue)?.name ?? "Sem pasta"

  const noteName = getFixedNoteName(content)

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
    const sanitized = sanitizeHtml(content)
    setIsSaving(true)
    try {
      const wasEditing = isEditing
      const saved = currentNote
        ? await updateNote(currentNote.id, {
            folderId,
            hashtags: hashtagsValue,
            content: sanitized,
          })
        : await createNote({
            folderId,
            hashtags: hashtagsValue,
            content: sanitized,
          })

      const savedContent = sanitizeHtml(saved.content)
      setCurrentNote(saved)
      setInitialContent(savedContent)
      setInitialHashtags(formatTags(parseTags(saved.hashtags)))
      setContent(savedContent)
      setTags(parseTags(saved.hashtags))
      onSaved?.(saved)

      toast({
        title: "Sucesso!",
        description: wasEditing ? "Nota atualizada." : "Nota criada.",
        variant: "success",
      })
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
    if (!currentNote) return
    try {
      await deleteNote(currentNote.id)
      toast({
        title: "Sucesso!",
        description: "Nota excluída.",
        variant: "success",
      })
      onDeleted?.()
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

  const saveRef = React.useRef<() => void>(() => {})
  saveRef.current = () => {
    if (isDirty && !isSaving) void handleSave()
  }

  React.useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault()
        saveRef.current()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 px-5 py-3">
        <nav
          aria-label="Localização da nota"
          className="flex min-w-0 flex-1 items-center gap-2 text-sm"
        >
          <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <Folder className="size-4 shrink-0" />
            <span className="truncate">{folderLabel}</span>
          </span>
          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" />
          <span className="flex min-w-0 items-center gap-1.5 font-medium">
            <FileText className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {isEditing ? noteName || "Nota fixa" : "Nova nota"}
            </span>
          </span>
        </nav>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:p-6">
        <div className="shrink-0 overflow-hidden rounded-2xl border border-border/70">
          <button
            type="button"
            onClick={() => setDetailsOpen((value) => !value)}
            aria-expanded={detailsOpen}
            className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-muted/50"
          >
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform",
                detailsOpen && "rotate-180"
              )}
            />
            Pasta e hashtags
            <span className="ml-auto truncate pl-2 text-xs font-normal text-muted-foreground">
              {folderLabel}
            </span>
          </button>

          {detailsOpen ? (
            <div className="space-y-4 border-t border-border/70 p-4">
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
                <label
                  htmlFor="fixed-note-hashtags"
                  className="flex items-center gap-1.5 text-sm font-medium"
                >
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
            </div>
          ) : null}
        </div>

        <div className="flex min-h-[16rem] flex-1 flex-col gap-2">
          <label className="shrink-0 text-sm font-medium">Nota</label>
          <div className="min-h-0 flex-1">
            <RichTextEditor
              ref={editorRef}
              value={content}
              onChange={setContent}
              placeholder="Escreva sua nota fixa..."
            />
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center px-5 pb-2 sm:px-6">
        <span className="text-xs text-muted-foreground">{statusText}</span>
      </div>

      <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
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
            Fechar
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

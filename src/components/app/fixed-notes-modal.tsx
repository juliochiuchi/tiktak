import * as React from "react"
import {
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  Hash,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react"

import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { FixedNoteForm } from "@/components/app/fixed-note-form"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useFixedNotes } from "@/hooks/use-fixed-note"
import { useToast } from "@/hooks/use-toast"
import { getFixedNoteName, matchesFixedNoteFilters } from "@/lib/fixed-note"
import { parseTags } from "@/lib/fixed-note-tags"
import type { FixedNote } from "@/lib/time-tracking"
import { cn } from "@/lib/utils"

const NO_FOLDER = "__none__"

type Selection = { type: "note"; id: string } | { type: "new" }

type FixedNotesModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function FixedNotesModal({ open, onOpenChange }: FixedNotesModalProps) {
  const { folders, notes, isLoading, deleteNote } = useFixedNotes()
  const { toast } = useToast()
  const [selection, setSelection] = React.useState<Selection | null>(null)
  const [leftOpen, setLeftOpen] = React.useState(true)
  const [expandedFolders, setExpandedFolders] = React.useState<string[]>([])
  const [nameQuery, setNameQuery] = React.useState("")
  const [tagQuery, setTagQuery] = React.useState("")

  const normalizedName = nameQuery.trim().toLowerCase()
  const normalizedTag = tagQuery.trim().toLowerCase()
  const isFiltering = normalizedName.length > 0 || normalizedTag.length > 0

  const visibleNotes = React.useMemo(
    () =>
      notes.filter((note) =>
        matchesFixedNoteFilters(note, normalizedName, normalizedTag)
      ),
    [notes, normalizedName, normalizedTag]
  )

  const notesByFolder = React.useMemo(() => {
    const map = new Map<string, FixedNote[]>()
    for (const note of visibleNotes) {
      const key = note.folderId ?? NO_FOLDER
      const list = map.get(key) ?? []
      list.push(note)
      map.set(key, list)
    }
    return map
  }, [visibleNotes])

  const unfiledNotes = notesByFolder.get(NO_FOLDER) ?? []
  const visibleFolders = folders.filter(
    (folder) => !isFiltering || (notesByFolder.get(folder.id)?.length ?? 0) > 0
  )
  const isEmpty = notes.length === 0 && folders.length === 0
  const hasResults = visibleFolders.length > 0 || unfiledNotes.length > 0

  const selectedNote =
    selection?.type === "note"
      ? notes.find((note) => note.id === selection.id) ?? null
      : null
  const showForm = selection?.type === "new" || Boolean(selectedNote)
  const formKey = selection?.type === "new" ? "new" : selectedNote?.id ?? "none"

  function toggleFolder(folderId: string) {
    setExpandedFolders((current) =>
      current.includes(folderId)
        ? current.filter((id) => id !== folderId)
        : [...current, folderId]
    )
  }

  function openFolder(folderId: string) {
    setLeftOpen(true)
    setExpandedFolders((current) =>
      current.includes(folderId) ? current : [...current, folderId]
    )
  }

  async function handleDeleteNote(id: string) {
    try {
      await deleteNote(id)
      if (selection?.type === "note" && selection.id === id) setSelection(null)
      toast({
        title: "Sucesso!",
        description: "Nota excluída.",
        variant: "success",
      })
    } catch {
      toast({
        title: "Não foi possível excluir",
        description: "Tente novamente.",
        variant: "error",
      })
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[min(92dvh,52rem)] max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[min(92dvh,52rem)]"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogTitle className="sr-only">Notas fixas</DialogTitle>
        <DialogDescription className="sr-only">
          Navegue pelas pastas e notas fixas, visualize ou continue editando.
        </DialogDescription>

        {/* Barra superior: alterna o painel de navegação, título e fechamento */}
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border/60 px-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-xl"
            onClick={() => setLeftOpen((value) => !value)}
            aria-label={leftOpen ? "Esconder navegação" : "Mostrar navegação"}
          >
            {leftOpen ? (
              <PanelLeftClose className="size-4" />
            ) : (
              <PanelLeftOpen className="size-4" />
            )}
          </Button>
          <div className="flex items-center gap-2">
            <div className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
              <Pin className="size-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">Notas fixas</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => setSelection({ type: "new" })}
            >
              <Plus className="size-4" />
              <span className="hidden sm:inline">Nova nota</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-xl"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar notas fixas"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          {leftOpen ? (
            <aside className="flex w-[min(20rem,85vw)] shrink-0 flex-col border-r border-border/60">
              <div className="flex shrink-0 flex-col gap-2 px-3 py-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={nameQuery}
                    onChange={(event) => setNameQuery(event.target.value)}
                    placeholder="Buscar por nome"
                    className="h-10 rounded-xl pl-9"
                    aria-label="Buscar por nome"
                  />
                </div>
                <div className="relative">
                  <Hash className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={tagQuery}
                    onChange={(event) => setTagQuery(event.target.value)}
                    placeholder="Buscar por hashtag"
                    className="h-10 rounded-xl pl-9"
                    aria-label="Buscar por hashtag"
                  />
                </div>
              </div>

              <div className="tt-scroll min-h-0 flex-1 overflow-y-auto p-3">
                {isLoading ? (
                  <NavSkeleton />
                ) : isEmpty ? (
                  <NavEmptyState onNew={() => setSelection({ type: "new" })} />
                ) : !hasResults ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                    <div className="grid size-11 place-items-center rounded-2xl bg-muted text-muted-foreground">
                      <Search className="size-5" />
                    </div>
                    <p className="text-sm font-medium">Nenhuma nota encontrada</p>
                    <p className="text-xs text-muted-foreground">
                      Ajuste os filtros de nome ou hashtag.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-1">
                    {visibleFolders.map((folder) => (
                      <FolderNode
                        key={folder.id}
                        name={folder.name}
                        notes={notesByFolder.get(folder.id) ?? []}
                        expanded={isFiltering || expandedFolders.includes(folder.id)}
                        onToggle={() => toggleFolder(folder.id)}
                        onOpenNote={(note) =>
                          setSelection({ type: "note", id: note.id })
                        }
                        onDeleteNote={handleDeleteNote}
                        activeId={selectedNote?.id ?? null}
                      />
                    ))}

                    {unfiledNotes.length > 0 ? (
                      <FolderNode
                        name="Sem pasta"
                        notes={unfiledNotes}
                        expanded={isFiltering || expandedFolders.includes(NO_FOLDER)}
                        onToggle={() => toggleFolder(NO_FOLDER)}
                        onOpenNote={(note) =>
                          setSelection({ type: "note", id: note.id })
                        }
                        onDeleteNote={handleDeleteNote}
                        activeId={selectedNote?.id ?? null}
                      />
                    ) : null}
                  </div>
                )}
              </div>
            </aside>
          ) : (
            <nav
              aria-label="Navegação de pastas"
              className="tt-scroll flex w-14 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-border/60 py-3"
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="rounded-xl"
                onClick={() => setSelection({ type: "new" })}
                aria-label="Nova nota"
                title="Nova nota"
              >
                <Plus className="size-4" />
              </Button>
              {folders.map((folder) => (
                <Button
                  key={folder.id}
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-xl"
                  onClick={() => openFolder(folder.id)}
                  aria-label={`Abrir pasta ${folder.name}`}
                  title={folder.name}
                >
                  <Folder className="size-4" />
                </Button>
              ))}
              {unfiledNotes.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="rounded-xl"
                  onClick={() => openFolder(NO_FOLDER)}
                  aria-label="Abrir notas sem pasta"
                  title="Sem pasta"
                >
                  <FolderOpen className="size-4" />
                </Button>
              ) : null}
            </nav>
          )}

          <section className="flex min-h-0 flex-1 flex-col">
            {showForm ? (
              <FixedNoteForm
                key={formKey}
                note={selectedNote}
                onClose={() => setSelection(null)}
                onSaved={(saved) => {
                  if (selection?.type === "new") {
                    setSelection({ type: "note", id: saved.id })
                  }
                }}
                onDeleted={() => setSelection(null)}
              />
            ) : (
              <RightEmptyState onNew={() => setSelection({ type: "new" })} />
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog.Root>
  )
}

type FolderNodeProps = {
  name: string
  notes: FixedNote[]
  expanded: boolean
  onToggle: () => void
  onOpenNote: (note: FixedNote) => void
  onDeleteNote: (id: string) => void | Promise<void>
  activeId: string | null
}

function FolderNode({
  name,
  notes,
  expanded,
  onToggle,
  onOpenNote,
  onDeleteNote,
  activeId,
}: FolderNodeProps) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className={cn(
          "flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-muted",
          expanded && "bg-muted/60"
        )}
      >
        <ChevronRight
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            expanded && "rotate-90"
          )}
        />
        {expanded ? (
          <FolderOpen className="size-4 shrink-0 text-primary" />
        ) : (
          <Folder className="size-4 shrink-0 text-muted-foreground" />
        )}
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{notes.length}</span>
      </button>

      {expanded ? (
        <div className="ml-4 mt-0.5 grid gap-0.5 border-l border-border/60 pl-2">
          {notes.length === 0 ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              Nenhuma nota nesta pasta
            </div>
          ) : (
            notes.map((note) => (
              <NoteRow
                key={note.id}
                note={note}
                active={note.id === activeId}
                onOpen={() => onOpenNote(note)}
                onDelete={onDeleteNote}
              />
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}

type NoteRowProps = {
  note: FixedNote
  active: boolean
  onOpen: () => void
  onDelete: (id: string) => void | Promise<void>
}

function NoteRow({ note, active, onOpen, onDelete }: NoteRowProps) {
  const preview = getFixedNoteName(note.content)
  const tags = parseTags(note.hashtags)

  return (
    <div
      className={cn(
        "group flex min-w-0 items-center gap-1 rounded-xl pr-1 transition-colors hover:bg-muted",
        active && "bg-muted"
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 rounded-xl px-3 py-2 text-left"
      >
        <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-sm">{preview || "Nota vazia"}</span>
          {tags.length > 0 ? (
            <span className="flex flex-wrap gap-1">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="max-w-full truncate rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary"
                >
                  {tag}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </button>

      <ConfirmDialog
        title="Excluir nota?"
        description="Essa ação não pode ser desfeita."
        confirmLabel="Excluir"
        onConfirm={() => void onDelete(note.id)}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="shrink-0 rounded-lg text-destructive opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
          aria-label="Excluir nota"
        >
          <Trash2 className="size-4" />
        </Button>
      </ConfirmDialog>
    </div>
  )
}

function NavEmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
      <div className="grid size-11 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Pin className="size-5" />
      </div>
      <p className="text-sm font-medium">Nenhuma nota fixa ainda</p>
      <p className="text-xs text-muted-foreground">
        Crie uma nota fixa e organize em pastas para vê-las aqui.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-1 rounded-xl"
        onClick={onNew}
      >
        <Plus className="size-4" />
        Criar nota fixa
      </Button>
    </div>
  )
}

function RightEmptyState({ onNew }: { onNew: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Pin className="size-6" />
      </div>
      <p className="text-sm font-medium">Selecione uma nota</p>
      <p className="max-w-xs text-xs text-muted-foreground">
        Escolha uma nota na navegação ao lado para visualizar ou continuar
        editando, ou crie uma nova nota fixa.
      </p>
      <Button
        type="button"
        className="mt-1 rounded-xl"
        onClick={onNew}
      >
        <Plus className="size-4" />
        Criar nota fixa
      </Button>
    </div>
  )
}

function NavSkeleton() {
  return (
    <div className="grid gap-2 p-1">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="flex items-center gap-2 rounded-xl px-3 py-2.5">
          <div className="size-4 shrink-0 animate-pulse rounded bg-muted" />
          <div className="h-4 flex-1 animate-pulse rounded bg-muted" />
          <div className="h-3 w-6 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}

import * as React from "react"
import {
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  Hash,
  Pin,
  Search,
  Trash2,
  X,
} from "lucide-react"

import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { FixedNoteDialog } from "@/components/app/fixed-note-dialog"
import { Button } from "@/components/ui/button"
import { Drawer, DrawerContent } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { useFixedNotes } from "@/hooks/use-fixed-note"
import { useToast } from "@/hooks/use-toast"
import { parseTags } from "@/lib/fixed-note-tags"
import type { FixedNote } from "@/lib/time-tracking"
import { cn } from "@/lib/utils"

const NO_FOLDER = "__none__"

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
function getNoteName(content: string) {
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

function matchesFilters(note: FixedNote, nameQuery: string, tagQuery: string) {
  if (nameQuery && !getNoteName(note.content).toLowerCase().includes(nameQuery)) {
    return false
  }
  if (tagQuery && !note.hashtags.toLowerCase().includes(tagQuery)) {
    return false
  }
  return true
}

type FixedNotesDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function FixedNotesDrawer({ open, onOpenChange }: FixedNotesDrawerProps) {
  const { folders, notes, isLoading, deleteNote } = useFixedNotes()
  const { toast } = useToast()
  const [expandedFolders, setExpandedFolders] = React.useState<string[]>([])
  const [activeNote, setActiveNote] = React.useState<FixedNote | null>(null)
  const [noteDialogOpen, setNoteDialogOpen] = React.useState(false)
  const [nameQuery, setNameQuery] = React.useState("")
  const [tagQuery, setTagQuery] = React.useState("")

  const normalizedName = nameQuery.trim().toLowerCase()
  const normalizedTag = tagQuery.trim().toLowerCase()
  const isFiltering = normalizedName.length > 0 || normalizedTag.length > 0

  const visibleNotes = React.useMemo(
    () => notes.filter((note) => matchesFilters(note, normalizedName, normalizedTag)),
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

  function toggleFolder(folderId: string) {
    setExpandedFolders((current) =>
      current.includes(folderId)
        ? current.filter((id) => id !== folderId)
        : [...current, folderId]
    )
  }

  function handleOpenNote(note: FixedNote) {
    setActiveNote(note)
    setNoteDialogOpen(true)
  }

  async function handleDeleteNote(id: string) {
    try {
      await deleteNote(id)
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
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        side="right"
        className="flex h-full w-[min(23rem,88vw)] flex-col p-0"
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b px-5">
          <div className="flex items-center gap-2">
            <div className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
              <Pin className="size-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">Notas fixas</span>
          </div>
          <Drawer.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-xl"
              aria-label="Fechar notas fixas"
            >
              <X className="size-4" />
            </Button>
          </Drawer.Close>
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-b px-3 py-3">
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

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {isLoading ? (
            <DrawerSkeleton />
          ) : isEmpty ? (
            <DrawerEmptyState />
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
                  onOpenNote={handleOpenNote}
                  onDeleteNote={handleDeleteNote}
                />
              ))}

              {unfiledNotes.length > 0 ? (
                <FolderNode
                  name="Sem pasta"
                  notes={unfiledNotes}
                  expanded={isFiltering || expandedFolders.includes(NO_FOLDER)}
                  onToggle={() => toggleFolder(NO_FOLDER)}
                  onOpenNote={handleOpenNote}
                  onDeleteNote={handleDeleteNote}
                />
              ) : null}
            </div>
          )}
        </div>
      </DrawerContent>

      <FixedNoteDialog
        open={noteDialogOpen}
        onOpenChange={setNoteDialogOpen}
        note={activeNote}
      />
    </Drawer.Root>
  )
}

type FolderNodeProps = {
  name: string
  notes: FixedNote[]
  expanded: boolean
  onToggle: () => void
  onOpenNote: (note: FixedNote) => void
  onDeleteNote: (id: string) => void | Promise<void>
}

function FolderNode({
  name,
  notes,
  expanded,
  onToggle,
  onOpenNote,
  onDeleteNote,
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
  onOpen: () => void
  onDelete: (id: string) => void | Promise<void>
}

function NoteRow({ note, onOpen, onDelete }: NoteRowProps) {
  const preview = getNoteName(note.content)
  const tags = parseTags(note.hashtags)

  return (
    <div className="group flex min-w-0 items-center gap-1 rounded-xl pr-1 transition-colors hover:bg-muted">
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

function DrawerEmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
      <div className="grid size-11 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Pin className="size-5" />
      </div>
      <p className="text-sm font-medium">Nenhuma nota fixa ainda</p>
      <p className="text-xs text-muted-foreground">
        Crie uma nota fixa e organize em pastas para vê-las aqui.
      </p>
    </div>
  )
}

function DrawerSkeleton() {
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

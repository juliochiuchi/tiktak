import { StickyNote } from "lucide-react"

import { NoteDialog } from "@/components/app/note-dialog"
import { formatDateWithWeekday } from "@/lib/time"
import type { DayNote } from "@/lib/time-tracking"

type DayNoteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  date: Date
  note?: DayNote
  isLoading?: boolean
  onSave: (content: string) => Promise<void>
}

export function DayNoteDialog({
  open,
  onOpenChange,
  date,
  note,
  isLoading = false,
  onSave,
}: DayNoteDialogProps) {
  return (
    <NoteDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Anotação do dia"
      description={formatDateWithWeekday(date)}
      icon={<StickyNote className="size-5" />}
      placeholder="Escreva suas anotações do dia..."
      content={note?.content}
      isLoading={isLoading}
      onSave={onSave}
    />
  )
}

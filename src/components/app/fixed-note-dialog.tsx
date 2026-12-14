import { Pin } from "lucide-react"

import { NoteDialog } from "@/components/app/note-dialog"
import type { FixedNote } from "@/lib/time-tracking"

type FixedNoteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  note?: FixedNote
  isLoading?: boolean
  onSave: (content: string) => Promise<void>
}

export function FixedNoteDialog({
  open,
  onOpenChange,
  note,
  isLoading = false,
  onSave,
}: FixedNoteDialogProps) {
  return (
    <NoteDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Notas fixas"
      description="Sempre disponíveis, independentes do dia ou da data"
      icon={<Pin className="size-5" />}
      placeholder="Escreva suas notas fixas..."
      content={note?.content}
      isLoading={isLoading}
      onSave={onSave}
    />
  )
}

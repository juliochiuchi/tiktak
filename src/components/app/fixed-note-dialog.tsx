import { FixedNoteForm } from "@/components/app/fixed-note-form"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import type { FixedNote } from "@/lib/time-tracking"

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
        className="flex h-[min(92dvh,52rem)] max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[min(92dvh,52rem)]"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogTitle className="sr-only">
          {note ? "Nota fixa" : "Nova nota fixa"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Sempre disponível, independente do dia ou da data
        </DialogDescription>

        {isLoading ? (
          <FixedNoteSkeleton />
        ) : (
          <FixedNoteForm
            note={note ?? null}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog.Root>
  )
}

function FixedNoteSkeleton() {
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-border/60 px-5 py-3">
        <div className="h-4 w-20 animate-pulse rounded bg-muted" />
        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-5 sm:p-6">
        <div className="h-12 shrink-0 animate-pulse rounded-2xl bg-muted" />
        <div className="min-h-[16rem] flex-1 animate-pulse rounded-2xl bg-muted" />
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 p-4 sm:p-5">
        <div className="h-10 w-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-10 w-28 animate-pulse rounded-2xl bg-muted" />
      </div>
    </>
  )
}

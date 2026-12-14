import * as React from "react"
import {
  getDayNotesSnapshot,
  reloadDayNotes,
  saveDayNote,
  subscribeDayNotes,
} from "@/stores/timeTrackingStore"

export function useDayNotes() {
  const snapshot = React.useSyncExternalStore(
    subscribeDayNotes,
    getDayNotesSnapshot,
    getDayNotesSnapshot
  )

  return {
    notes: snapshot.notes,
    isLoading: snapshot.isLoading,
    error: snapshot.error,
    reload: reloadDayNotes,
    saveNote: (date: string, content: string) => saveDayNote(date, content),
  }
}

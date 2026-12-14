import * as React from "react"
import {
  getFixedNoteSnapshot,
  reloadFixedNote,
  saveFixedNote,
  subscribeFixedNote,
} from "@/stores/timeTrackingStore"

export function useFixedNote() {
  const snapshot = React.useSyncExternalStore(
    subscribeFixedNote,
    getFixedNoteSnapshot,
    getFixedNoteSnapshot
  )

  return {
    note: snapshot.note,
    isLoading: snapshot.isLoading,
    error: snapshot.error,
    reload: reloadFixedNote,
    saveNote: (content: string) => saveFixedNote(content),
  }
}

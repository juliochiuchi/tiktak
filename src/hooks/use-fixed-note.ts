import * as React from "react"
import {
  addFixedNote,
  addFixedNoteFolderByName,
  editFixedNote,
  getFixedNotesSnapshot,
  reloadFixedNotes,
  removeFixedNote,
  subscribeFixedNotes,
} from "@/stores/timeTrackingStore"

export function useFixedNotes() {
  const snapshot = React.useSyncExternalStore(
    subscribeFixedNotes,
    getFixedNotesSnapshot,
    getFixedNotesSnapshot
  )

  return {
    folders: snapshot.folders,
    notes: snapshot.notes,
    isLoading: snapshot.isLoading,
    error: snapshot.error,
    reload: reloadFixedNotes,
    createFolder: (name: string) => addFixedNoteFolderByName(name),
    createNote: (input: { folderId: string | null; hashtags: string; content: string }) =>
      addFixedNote(input),
    updateNote: (
      id: string,
      input: { folderId: string | null; hashtags: string; content: string }
    ) => editFixedNote(id, input),
    deleteNote: (id: string) => removeFixedNote(id),
  }
}

import { dayjs } from "@/lib/dayjs"
import {
  type DayNote,
  type FixedNote,
  type Project,
  type PunchRecord,
  type PunchType,
  type TaskEntry,
  type Vacation,
  createId,
} from "@/lib/time-tracking"
import {
  createDayNote,
  createFixedNote,
  createProject,
  createPunchRecord,
  createTaskEntry,
  createVacation,
  deletePunchRecord,
  deleteTaskEntry,
  deleteVacation,
  listDayNotes,
  listFixedNotes,
  listProjects,
  listPunchRecords,
  listTaskEntries,
  listVacations,
  migrateLocalPunchRecordsToSupabase,
  migrateLocalTaskEntriesToSupabase,
  upsertProjectsFromNames,
  updateDayNote,
  updateFixedNote,
  updatePunchRecord,
  updateTaskEntry,
  updateVacation,
} from "@/services/timeTrackingApi"
import { hasHolidayRecordForDay } from "@/lib/punch"
import { getDayKey } from "@/lib/time"

type TaskEntriesState = {
  entries: TaskEntry[]
  isLoading: boolean
  error: unknown
}

type PunchRecordsState = {
  records: PunchRecord[]
  isLoading: boolean
  error: unknown
}

type ProjectsState = {
  projects: Project[]
  isLoading: boolean
  error: unknown
}

type VacationsState = {
  vacations: Vacation[]
  isLoading: boolean
  error: unknown
}

type DayNotesState = {
  notes: DayNote[]
  isLoading: boolean
  error: unknown
}

type FixedNoteState = {
  note: FixedNote | null
  isLoading: boolean
  error: unknown
}

let taskEntriesState: TaskEntriesState = { entries: [], isLoading: true, error: null }
let punchRecordsState: PunchRecordsState = { records: [], isLoading: true, error: null }
let projectsState: ProjectsState = { projects: [], isLoading: true, error: null }
let vacationsState: VacationsState = { vacations: [], isLoading: true, error: null }
let dayNotesState: DayNotesState = { notes: [], isLoading: true, error: null }
let fixedNoteState: FixedNoteState = { note: null, isLoading: true, error: null }

const taskEntriesListeners = new Set<() => void>()
const punchRecordsListeners = new Set<() => void>()
const projectsListeners = new Set<() => void>()
const vacationsListeners = new Set<() => void>()
const dayNotesListeners = new Set<() => void>()
const fixedNoteListeners = new Set<() => void>()

function notifyTaskEntries() {
  for (const listener of taskEntriesListeners) listener()
}

function notifyPunchRecords() {
  for (const listener of punchRecordsListeners) listener()
}

function notifyProjects() {
  for (const listener of projectsListeners) listener()
}

function notifyVacations() {
  for (const listener of vacationsListeners) listener()
}

function notifyDayNotes() {
  for (const listener of dayNotesListeners) listener()
}

function notifyFixedNote() {
  for (const listener of fixedNoteListeners) listener()
}

export function subscribeTaskEntries(listener: () => void) {
  taskEntriesListeners.add(listener)
  return () => taskEntriesListeners.delete(listener)
}

export function getTaskEntriesSnapshot() {
  return taskEntriesState
}

export function subscribePunchRecords(listener: () => void) {
  punchRecordsListeners.add(listener)
  return () => punchRecordsListeners.delete(listener)
}

export function getPunchRecordsSnapshot() {
  return punchRecordsState
}

export function subscribeProjects(listener: () => void) {
  projectsListeners.add(listener)
  return () => projectsListeners.delete(listener)
}

export function getProjectsSnapshot() {
  return projectsState
}

export function subscribeVacations(listener: () => void) {
  vacationsListeners.add(listener)
  return () => vacationsListeners.delete(listener)
}

export function getVacationsSnapshot() {
  return vacationsState
}

export function subscribeDayNotes(listener: () => void) {
  dayNotesListeners.add(listener)
  return () => dayNotesListeners.delete(listener)
}

export function getDayNotesSnapshot() {
  return dayNotesState
}

export function subscribeFixedNote(listener: () => void) {
  fixedNoteListeners.add(listener)
  return () => fixedNoteListeners.delete(listener)
}

export function getFixedNoteSnapshot() {
  return fixedNoteState
}

export async function reloadTaskEntries(): Promise<void> {
  taskEntriesState = { ...taskEntriesState, isLoading: true, error: null }
  notifyTaskEntries()

  try {
    await migrateLocalTaskEntriesToSupabase()
    const entries = await listTaskEntries()
    taskEntriesState = { entries, isLoading: false, error: null }
  } catch (error) {
    taskEntriesState = { ...taskEntriesState, isLoading: false, error }
  }
  notifyTaskEntries()
}

export async function reloadProjects(): Promise<void> {
  projectsState = { ...projectsState, isLoading: true, error: null }
  notifyProjects()

  try {
    await migrateLocalTaskEntriesToSupabase()
    const projects = await listProjects()
    projectsState = { projects, isLoading: false, error: null }
  } catch (error) {
    projectsState = { ...projectsState, isLoading: false, error }
  }
  notifyProjects()
}

export async function reloadPunchRecords(): Promise<void> {
  punchRecordsState = { ...punchRecordsState, isLoading: true, error: null }
  notifyPunchRecords()

  try {
    await migrateLocalPunchRecordsToSupabase()
    const records = await listPunchRecords()
    punchRecordsState = { records, isLoading: false, error: null }
  } catch (error) {
    punchRecordsState = { ...punchRecordsState, isLoading: false, error }
  }
  notifyPunchRecords()
}

export async function reloadVacations(): Promise<void> {
  vacationsState = { ...vacationsState, isLoading: true, error: null }
  notifyVacations()

  try {
    const vacations = await listVacations()
    vacationsState = { vacations, isLoading: false, error: null }
  } catch (error) {
    vacationsState = { ...vacationsState, isLoading: false, error }
  }
  notifyVacations()
}

export async function reloadDayNotes(): Promise<void> {
  dayNotesState = { ...dayNotesState, isLoading: true, error: null }
  notifyDayNotes()

  try {
    const notes = await listDayNotes()
    dayNotesState = { notes, isLoading: false, error: null }
  } catch (error) {
    dayNotesState = { ...dayNotesState, isLoading: false, error }
  }
  notifyDayNotes()
}

export async function reloadFixedNote(): Promise<void> {
  fixedNoteState = { ...fixedNoteState, isLoading: true, error: null }
  notifyFixedNote()

  try {
    const notes = await listFixedNotes()
    fixedNoteState = { note: notes[0] ?? null, isLoading: false, error: null }
  } catch (error) {
    fixedNoteState = { ...fixedNoteState, isLoading: false, error }
  }
  notifyFixedNote()
}

export async function addTaskEntry(input: Omit<TaskEntry, "id" | "createdAt">): Promise<TaskEntry> {
  const now = new Date()
  const entry: TaskEntry = {
    id: createId(),
    createdAt: now.toISOString(),
    ...input,
  }

  await upsertProjectsFromNames([entry.project])
  const saved = await createTaskEntry(entry)
  taskEntriesState = {
    ...taskEntriesState,
    entries: [saved, ...taskEntriesState.entries.filter((e) => e.id !== saved.id)],
  }
  notifyTaskEntries()
  await reloadProjects()
  return saved
}

export async function editTaskEntry(
  id: string,
  updates: Partial<Omit<TaskEntry, "id" | "createdAt">>
): Promise<TaskEntry> {
  if (updates.project) {
    await upsertProjectsFromNames([updates.project])
  }
  const saved = await updateTaskEntry(id, updates)
  taskEntriesState = {
    ...taskEntriesState,
    entries: taskEntriesState.entries.map((e) => (e.id === id ? saved : e)),
  }
  notifyTaskEntries()
  if (updates.project) {
    await reloadProjects()
  }
  return saved
}

export async function removeTaskEntry(id: string): Promise<void> {
  await deleteTaskEntry(id)
  taskEntriesState = {
    ...taskEntriesState,
    entries: taskEntriesState.entries.filter((e) => e.id !== id),
  }
  notifyTaskEntries()
}

export async function addPunchRecord(
  type: PunchType,
  timestamp?: Date,
  holiday?: boolean
): Promise<PunchRecord> {
  const isHoliday = holiday ?? type === "holiday"
  const effectiveTimestamp = isHoliday
    ? dayjs(timestamp).startOf("day").toDate()
    : (timestamp ?? new Date())
  const dayKey = getDayKey(effectiveTimestamp)

  if (!isHoliday && hasHolidayRecordForDay(punchRecordsState.records, dayKey)) {
    throw new Error(
      "Este dia já possui feriado cadastrado. Não é permitido bater ponto."
    )
  }

  if (isHoliday && hasHolidayRecordForDay(punchRecordsState.records, dayKey)) {
    throw new Error("Este dia já possui um feriado cadastrado.")
  }

  const record: PunchRecord = {
    id: createId(),
    type,
    timestamp: effectiveTimestamp.toISOString(),
    holiday: isHoliday,
  }

  const saved = await createPunchRecord(record)
  punchRecordsState = {
    ...punchRecordsState,
    records: [saved, ...punchRecordsState.records.filter((r) => r.id !== saved.id)],
  }
  notifyPunchRecords()
  return saved
}

export async function editPunchRecord(
  id: string,
  updates: Partial<Omit<PunchRecord, "id">>
): Promise<PunchRecord> {
  const existing = punchRecordsState.records.find((r) => r.id === id)
  if (existing) {
    const nextTimestamp = updates.timestamp ?? existing.timestamp
    const nextType = updates.type ?? existing.type
    const nextIsHoliday = updates.holiday ?? (nextType === "holiday")
    const dayKey = getDayKey(new Date(nextTimestamp))

    if (!nextIsHoliday && hasHolidayRecordForDay(punchRecordsState.records, dayKey, id)) {
      throw new Error(
        "Este dia já possui feriado cadastrado. Não é permitido alterar para batida de ponto."
      )
    }

    if (nextIsHoliday && hasHolidayRecordForDay(punchRecordsState.records, dayKey, id)) {
      throw new Error("Este dia já possui um feriado cadastrado.")
    }
  }

  const saved = await updatePunchRecord(id, updates)
  punchRecordsState = {
    ...punchRecordsState,
    records: punchRecordsState.records.map((r) => (r.id === id ? saved : r)),
  }
  notifyPunchRecords()
  return saved
}

export async function removePunchRecord(id: string): Promise<void> {
  await deletePunchRecord(id)
  punchRecordsState = {
    ...punchRecordsState,
    records: punchRecordsState.records.filter((r) => r.id !== id),
  }
  notifyPunchRecords()
}

export async function addProjectByName(name: string): Promise<Project> {
  const normalizedName = name.trim()
  if (!normalizedName) {
    throw new Error("Project name is required")
  }

  const existing = projectsState.projects.find(
    (project) => project.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase()
  )
  if (existing) return existing

  const project: Project = {
    id: createId(),
    name: normalizedName,
    createdAt: new Date().toISOString(),
  }

  try {
    const saved = await createProject(project)
    projectsState = {
      ...projectsState,
      projects: [...projectsState.projects, saved].sort((a, b) => a.name.localeCompare(b.name)),
    }
    notifyProjects()
    return saved
  } catch {
    await upsertProjectsFromNames([normalizedName])
    await reloadProjects()
    const loaded = projectsState.projects.find(
      (item) => item.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase()
    )
    if (!loaded) {
      throw new Error("Project could not be loaded")
    }
    return loaded
  }
}

type CreateVacationInput = {
  initDate: string
  endDate: string
}

export async function addVacation(input: CreateVacationInput): Promise<Vacation> {
  const now = new Date()
  const vacation: Vacation = {
    id: createId(),
    initDate: input.initDate,
    endDate: input.endDate,
    createdAt: now.toISOString(),
  }

  const saved = await createVacation(vacation)
  vacationsState = {
    ...vacationsState,
    vacations: [saved, ...vacationsState.vacations.filter((v) => v.id !== saved.id)],
  }
  notifyVacations()
  return saved
}

type UpdateVacationInput = {
  id: string
  initDate: string
  endDate: string
}

export async function updateVacationById(input: UpdateVacationInput): Promise<Vacation> {
  const existing = vacationsState.vacations.find((v) => v.id === input.id)
  if (!existing) {
    throw new Error("Vacation not found")
  }
  const updated: Vacation = {
    ...existing,
    initDate: input.initDate,
    endDate: input.endDate,
  }
  const saved = await updateVacation(updated)
  vacationsState = {
    ...vacationsState,
    vacations: vacationsState.vacations.map((v) =>
      v.id === saved.id ? saved : v,
    ),
  }
  notifyVacations()
  return saved
}

export async function removeVacation(id: string): Promise<void> {
  await deleteVacation(id)
  vacationsState = {
    ...vacationsState,
    vacations: vacationsState.vacations.filter((v) => v.id !== id),
  }
  notifyVacations()
}

export async function saveDayNote(date: string, content: string): Promise<DayNote> {
  const existing = dayNotesState.notes.find((note) => note.date === date)

  if (existing) {
    const saved = await updateDayNote(existing.id, { content })
    dayNotesState = {
      ...dayNotesState,
      notes: dayNotesState.notes.map((note) => (note.id === saved.id ? saved : note)),
    }
    notifyDayNotes()
    return saved
  }

  const now = new Date().toISOString()
  const note: DayNote = {
    id: createId(),
    date,
    content,
    createdAt: now,
    updatedAt: now,
  }

  const saved = await createDayNote(note)
  dayNotesState = {
    ...dayNotesState,
    notes: [saved, ...dayNotesState.notes.filter((item) => item.id !== saved.id)],
  }
  notifyDayNotes()
  return saved
}

export async function saveFixedNote(content: string): Promise<FixedNote> {
  const existing = fixedNoteState.note

  if (existing) {
    const saved = await updateFixedNote(existing.id, { content })
    fixedNoteState = { ...fixedNoteState, note: saved }
    notifyFixedNote()
    return saved
  }

  const now = new Date().toISOString()
  const note: FixedNote = {
    id: createId(),
    content,
    createdAt: now,
    updatedAt: now,
  }

  const saved = await createFixedNote(note)
  fixedNoteState = { ...fixedNoteState, note: saved }
  notifyFixedNote()
  return saved
}

if (typeof window !== "undefined") {
  void reloadTaskEntries()
  void reloadPunchRecords()
  void reloadProjects()
  void reloadVacations()
  void reloadDayNotes()
  void reloadFixedNote()
}

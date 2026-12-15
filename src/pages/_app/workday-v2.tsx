import * as React from "react"
import { Link, createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import {
  CalendarDays,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListTodo,
  LogIn,
  LogOut,
  Plus,
  X,
  Pencil,
  Trash2,
  Check,
  Search,
  Copy,
  ExternalLink,
  ListChecks,
  PlaneTakeoff,
  Pin,
  StickyNote,
  TriangleAlert,
} from "lucide-react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { DatePicker } from "@/components/app/date-picker"
import { ConfirmDialog } from "@/components/app/confirm-dialog"
import { DayNoteDialog } from "@/components/app/day-note-dialog"
import { FixedNoteDialog } from "@/components/app/fixed-note-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Drawer, DrawerContent } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { TimeInput } from "@/components/ui/time-input"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { usePunchRecords } from "@/hooks/use-punch-records"
import { useTaskEntries } from "@/hooks/use-task-entries"
import { useProjects } from "@/hooks/use-projects"
import { useVacations } from "@/hooks/use-vacations"
import { useDayNotes } from "@/hooks/use-day-notes"
import { useFixedNotes } from "@/hooks/use-fixed-note"
import {
  getRecordsForDay,
  getWorkedMinutesForDay,
  getWorkedMinutesForDayClosed,
  hasHolidayRecordForDay,
  isHolidayDay,
} from "@/lib/punch"
import { groupTasksByDate, getMinutesForDate } from "@/lib/tasks"
import { dayjs } from "@/lib/dayjs"
import { parseTimeInput } from "@/lib/time-input"
import {
  formatClockTime,
  formatDateLong,
  formatDateWithWeekday,
  formatDurationMinutes,
  formatSeconds,
  getDayKey,
  getDayKeysInRange,
  parseDayKey,
} from "@/lib/time"
import {
  isDayInVacation,
  hasVacationOverlap,
} from "@/lib/vacations"
import { cn } from "@/lib/utils"

export const Route = createFileRoute("/_app/workday-v2")({
  validateSearch: z.object({
    date: z.string().optional(),
  }),
  component: WorkdayV2,
})

const createTaskSchema = z.object({
  description: z.string().min(1, "Informe uma descrição"),
  project: z.string().min(1, "Selecione um projeto"),
  date: z.date(),
  duration: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  logged: z.boolean().default(false),
  jiraIssueKey: z.string().default(""),
  branchName: z.string().default(""),
  jiraUrl: z.string().default(""),
})

type CreateTaskValues = z.input<typeof createTaskSchema>

function durationToMinutes(value: string) {
  const [hoursText, minutesText] = value.split(":")
  const hours = Number(hoursText ?? 0)
  const minutes = Number(minutesText ?? 0)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0
  return Math.max(0, hours) * 60 + Math.min(59, Math.max(0, minutes))
}

function getTaskDescriptionText(description: string) {
  return description.trim()
}

function getGroupedDescriptions(
  entries: Array<{
    description: string
  }>
) {
  return entries
    .map((entry) => getTaskDescriptionText(entry.description))
    .filter(Boolean)
    .map((text) => `* ${text}`)
    .join("\n")
}

async function copyToClipboard(value: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value)
    return
  }
  if (typeof document === "undefined") {
    throw new Error("Área de transferência indisponível")
  }
  const textarea = document.createElement("textarea")
  textarea.value = value
  textarea.setAttribute("readonly", "")
  textarea.style.position = "fixed"
  textarea.style.opacity = "0"
  textarea.style.pointerEvents = "none"
  document.body.appendChild(textarea)
  textarea.select()
  const didCopy = document.execCommand("copy")
  document.body.removeChild(textarea)
  if (!didCopy) {
    throw new Error("Área de transferência indisponível")
  }
}

type WeekDay = {
  dayKey: string
  date: Date
  dayName: string
  dayNumber: string
  isToday: boolean
  isSelected: boolean
  hasPunches: boolean
  hasTasks: boolean
  isHoliday: boolean
  isVacation: boolean
  workedMinutes: number
  taskMinutes: number
}

function WorkdayV2() {
  const search = Route.useSearch()
  const initialDate = parseDayKey(search.date ?? "") ?? new Date()
  const [selectedDate, setSelectedDate] = React.useState<Date>(initialDate)
  const [now, setNow] = React.useState(() => new Date())
  const [punchDrawerOpen, setPunchDrawerOpen] = React.useState(false)
  const [tasksDrawerOpen, setTasksDrawerOpen] = React.useState(false)
  const [vacationDrawerOpen, setVacationDrawerOpen] = React.useState(false)
  const [noteDialogOpen, setNoteDialogOpen] = React.useState(false)
  const [fixedNoteDialogOpen, setFixedNoteDialogOpen] = React.useState(false)

  const { records, reload: reloadPunchRecords } = usePunchRecords()
  const { entries, reload: reloadTaskEntries } = useTaskEntries()
  const { reload: reloadProjects } = useProjects()
  const { vacations, reload: reloadVacations } = useVacations()
  const {
    notes: dayNotes,
    isLoading: dayNotesLoading,
    reload: reloadDayNotes,
    saveNote,
  } = useDayNotes()
  const {
    isLoading: fixedNotesLoading,
    reload: reloadFixedNotes,
  } = useFixedNotes()

  const selectedDayKey = getDayKey(selectedDate)
  const activeNote = dayNotes.find((note) => note.date === selectedDayKey)

  React.useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  React.useEffect(() => {
    void reloadPunchRecords()
    void reloadTaskEntries()
    void reloadProjects()
    void reloadVacations()
    void reloadDayNotes()
    void reloadFixedNotes()
  }, [
    reloadPunchRecords,
    reloadTaskEntries,
    reloadProjects,
    reloadVacations,
    reloadDayNotes,
    reloadFixedNotes,
  ])

  const { weekStart, weekEnd, weekDayKeys } = React.useMemo(() => {
    const weekStart = dayjs(selectedDate).startOf("week").toDate()
    const weekEnd = dayjs(selectedDate).endOf("week").toDate()
    const weekDayKeys = getDayKeysInRange(weekStart, weekEnd)
    return { weekStart, weekEnd, weekDayKeys }
  }, [selectedDate])

  const todayKey = getDayKey(now)

  const weekDays: WeekDay[] = React.useMemo(() => {
    return weekDayKeys.map((dayKey) => {
      const date = parseDayKey(dayKey) ?? new Date()
      const dayPunches = getRecordsForDay(records, dayKey)
      const dayTasks = entries.filter((e) => e.date === dayKey)
      return {
        dayKey,
        date,
        dayName: dayjs(date).format("ddd"),
        dayNumber: dayjs(date).format("DD"),
        isToday: dayKey === todayKey,
        isSelected: dayKey === selectedDayKey,
        hasPunches: dayPunches.length > 0,
        hasTasks: dayTasks.length > 0,
        isHoliday: isHolidayDay(records, dayKey),
        isVacation: isDayInVacation(vacations, dayKey),
        workedMinutes: getWorkedMinutesForDayClosed(records, dayKey),
        taskMinutes: getMinutesForDate(entries, dayKey),
      }
    })
  }, [weekDayKeys, records, entries, vacations, todayKey, selectedDayKey])

  const todayRecords = getRecordsForDay(records, selectedDayKey).sort(
    (a, b) => (a.timestamp < b.timestamp ? -1 : 1)
  )
  const isToday = selectedDayKey === todayKey
  const totalWorkedMinutes = isToday
    ? getWorkedMinutesForDay(records, selectedDayKey, now)
    : getWorkedMinutesForDayClosed(records, selectedDayKey)
  const totalWorkedMinutesClosed = getWorkedMinutesForDayClosed(
    records,
    selectedDayKey
  )
  const targetWorkedMinutes = 8 * 60
  const firstEntryRecord = todayRecords.find((r) => r.type === "in")
  const lastRecord = todayRecords.at(-1)

  const suggestedLastPunch = React.useMemo(() => {
    if (todayRecords.length === 0) return "Inicie uma entrada"
    if (totalWorkedMinutes >= targetWorkedMinutes) return "Meta atingida"
    if (!firstEntryRecord) return "Inicie uma entrada"
    if (lastRecord?.type !== "in") return "Abra uma entrada"

    const remainingWorkedMinutes = Math.max(
      0,
      targetWorkedMinutes - totalWorkedMinutesClosed
    )
    const suggestedTime = dayjs(new Date(lastRecord.timestamp))
      .second(0)
      .millisecond(0)
      .add(remainingWorkedMinutes, "minute")
      .toDate()

    return formatClockTime(suggestedTime)
  }, [
    firstEntryRecord,
    lastRecord,
    targetWorkedMinutes,
    totalWorkedMinutesClosed,
    todayRecords,
    totalWorkedMinutes,
  ])

  const activeEntries = React.useMemo(
    () => entries.filter((entry) => entry.date === selectedDayKey),
    [selectedDayKey, entries]
  )
  const totalTaskMinutes = getMinutesForDate(entries, selectedDayKey)
  const hasUnloggedDayTasks = activeEntries.some((entry) => !entry.logged)
  const allDayTasksLogged =
    activeEntries.length > 0 && activeEntries.every((entry) => entry.logged)

  function navigateWeek(direction: -1 | 1) {
    const next = dayjs(selectedDate)
      .add(direction * 7, "day")
      .toDate()
    setSelectedDate(next)
  }

  function handleSelectWeekDay(dayKey: string) {
    const date = parseDayKey(dayKey)
    if (date) setSelectedDate(date)
  }

  const weekWorkedMinutes = weekDays.reduce(
    (acc, d) => acc + d.workedMinutes,
    0
  )
  const weekTaskMinutes = weekDays.reduce(
    (acc, d) => acc + d.taskMinutes,
    0
  )

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">Workday</h1>
            <Badge className="rounded-full bg-primary/10 text-primary">
              V2
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Versão nova com drawers laterais e visualização de semana.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
          <div className="space-y-1.5">
            <div className="text-sm font-medium text-muted-foreground">
              Dia ativo
            </div>
            <DatePicker
              value={selectedDate}
              onChange={(next) => {
                if (!next) return
                setSelectedDate(next)
              }}
              className="h-11 w-full rounded-2xl sm:w-44 sm:shrink-0"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 justify-center gap-2 rounded-2xl px-4 sm:px-5 sm:self-end"
            onClick={() => setVacationDrawerOpen(true)}
          >
            <PlaneTakeoff className="size-4" />
            Gerenciar férias
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 justify-center gap-2 rounded-2xl px-4 sm:px-5 sm:self-end"
            onClick={() => setFixedNoteDialogOpen(true)}
          >
            <Pin className="size-4" />
            Criar nota fixa
          </Button>
        </div>
      </header>

      <Card className="overflow-hidden border-border/70 bg-card/90">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-xl cursor-pointer"
              onClick={() => navigateWeek(-1)}
              aria-label="Semana anterior"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <div className="flex flex-col items-center">
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Semana
              </div>
              <div className="mt-1 text-sm font-medium">
                {dayjs(weekStart).format("DD/MM")} —{" "}
                {dayjs(weekEnd).format("DD/MM/YYYY")}
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-xl cursor-pointer"
              onClick={() => navigateWeek(1)}
              aria-label="Próxima semana"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
            {weekDays.map((day) => (
              <button
                key={day.dayKey}
                type="button"
                onClick={() => handleSelectWeekDay(day.dayKey)}
                className={cn(
                  "group relative flex flex-col items-center gap-1 rounded-2xl border p-2 sm:p-3 transition-all cursor-pointer",
                  day.isVacation && !day.isSelected && !day.isHoliday && "border-purple-300 bg-purple-50 dark:border-purple-500/40 dark:bg-purple-500/10",
                  day.isHoliday && !day.isSelected && "border-teal-300 bg-teal-50 dark:border-teal-500/40 dark:bg-teal-500/10",
                  day.isSelected
                    ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                    : day.isHoliday
                      ? "border-teal-300 bg-teal-50 hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-500/10 dark:hover:bg-teal-500/20"
                      : day.isVacation
                        ? "border-purple-300 bg-purple-50 hover:bg-purple-100 dark:border-purple-500/40 dark:bg-purple-500/10 dark:hover:bg-purple-500/20"
                        : "border-border/60 hover:border-border hover:bg-muted/40"
                )}
              >
                {day.isHoliday && (
                  <Badge
                    className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-teal-600 px-2 py-0 text-[0.55rem] font-semibold uppercase tracking-wider text-white shadow-sm dark:bg-teal-500 dark:text-teal-950"
                  >
                    Feriado
                  </Badge>
                )}
                {day.isVacation && !day.isHoliday && (
                  <Badge
                    className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-purple-600 px-2 py-0 text-[0.55rem] font-semibold uppercase tracking-wider text-white shadow-sm dark:bg-purple-500 dark:text-purple-950"
                  >
                    Férias
                  </Badge>
                )}
                <span
                  className={cn(
                    "text-[0.65rem] font-semibold uppercase tracking-wider sm:text-[0.7rem]",
                    day.isToday
                      ? "text-primary"
                      : day.isSelected
                        ? "text-foreground"
                        : day.isHoliday
                          ? "text-teal-700 dark:text-teal-300"
                          : day.isVacation
                            ? "text-purple-700 dark:text-purple-300"
                            : "text-muted-foreground"
                  )}
                >
                  {day.dayName}
                </span>
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-xl text-sm font-semibold sm:size-8 sm:text-base",
                    day.isToday &&
                    !day.isSelected &&
                    "bg-primary text-primary-foreground",
                    day.isSelected &&
                    "bg-primary text-primary-foreground",
                    day.isHoliday &&
                    !day.isToday &&
                    !day.isSelected &&
                    "bg-teal-600 text-white dark:bg-teal-500 dark:text-teal-950",
                    day.isVacation &&
                    !day.isToday &&
                    !day.isSelected &&
                    !day.isHoliday &&
                    "bg-purple-600 text-white dark:bg-purple-500 dark:text-purple-950"
                  )}
                >
                  {day.dayNumber}
                </span>
                <div className="mt-1 flex items-center gap-1">
                  <span
                    className={cn(
                      "size-1.5 rounded-full sm:size-2",
                      day.isHoliday
                        ? "bg-teal-600"
                        : day.isVacation
                          ? "bg-purple-600"
                          : day.hasPunches
                            ? "bg-emerald-500"
                            : "bg-transparent"
                    )}
                    aria-hidden
                  />
                  <span
                    className={cn(
                      "size-1.5 rounded-full sm:size-2",
                      day.hasTasks ? "bg-indigo-500" : "bg-transparent"
                    )}
                    aria-hidden
                  />
                </div>
                <div
                  className={cn(
                    "mt-1 line-clamp-1 text-[0.6rem] font-medium sm:text-[0.7rem]",
                    day.isHoliday
                      ? "text-teal-700 dark:text-teal-300"
                      : day.isVacation
                        ? "text-purple-700 dark:text-purple-300"
                        : "text-muted-foreground"
                  )}
                >
                  {day.isVacation ? "Férias" : formatDurationMinutes(day.workedMinutes)}
                </div>
              </button>
            ))}
          </div>

          <Separator className="my-5" />

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Horas semanais trabalhadas
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {formatDurationMinutes(weekWorkedMinutes)}
              </div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Horas semanais em tarefas
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {formatDurationMinutes(weekTaskMinutes)}
              </div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Meta semanal
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {formatDurationMinutes(40 * 60)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-border/70 bg-linear-to-b from-background via-background to-muted/40 shadow-sm">
        <CardContent className="p-5 sm:p-6 lg:p-8">
          <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-6 text-center sm:px-6 sm:py-8">
            <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-1">
              <span className="text-[clamp(3.25rem,16vw,5.75rem)] leading-none font-light tracking-tight">
                {formatClockTime(now)}
              </span>
              <span className="pb-2 text-[clamp(1.5rem,6vw,2.25rem)] leading-none font-light text-muted-foreground sm:pb-3">
                {formatSeconds(now)}
              </span>
            </div>

            <div className="mt-3 max-w-md text-sm text-muted-foreground">
              {formatDateWithWeekday(selectedDate)}
            </div>

            <div className="mt-6 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
              <div className="flex flex-col items-center rounded-2xl border border-border/60 bg-card p-4 text-center">
                <div className="flex items-center justify-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <Clock className="size-3.5 shrink-0" />
                  Horas trabalhadas
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight">
                  {formatDurationMinutes(totalWorkedMinutes)}
                </div>
              </div>
              <div className="flex flex-col items-center rounded-2xl border border-border/60 bg-card p-4 text-center">
                <div className="flex items-center justify-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  <ListTodo className="size-3.5 shrink-0" />
                  Horas em tarefas
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight">
                  {formatDurationMinutes(totalTaskMinutes)}
                </div>
              </div>
            </div>

            <div className="mt-4 w-full max-w-2xl rounded-2xl border border-border/60 bg-card p-4">
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Último ponto sugerido
              </div>
              <div className="mt-2 text-lg font-semibold tracking-tight">
                {suggestedLastPunch}
              </div>
            </div>

            <div className="mt-8 flex w-full flex-col items-center gap-5">
              <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-3">
                <Button
                  type="button"
                  className="h-14 w-full justify-center gap-2 rounded-2xl px-5 text-base"
                  onClick={() => setPunchDrawerOpen(true)}
                >
                  <Clock className="size-5 shrink-0" />
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-semibold leading-none">
                      Bater ponto
                    </span>
                    <span className="mt-1 text-[0.7rem] font-normal text-primary-foreground/80">
                      {todayRecords.length} registros
                    </span>
                  </div>
                </Button>

                <Button
                  type="button"
                  className="relative h-14 w-full justify-center gap-2 rounded-2xl px-5 text-base"
                  onClick={() => setTasksDrawerOpen(true)}
                >
                  <ListChecks className="size-5 shrink-0" />
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-semibold leading-none">
                      Tarefas
                    </span>
                    <span className="mt-1 text-[0.7rem] font-normal text-primary-foreground/80">
                      {activeEntries.length} tarefas
                    </span>
                  </div>
                  {(hasUnloggedDayTasks || allDayTasksLogged) && (
                    <span
                      role="img"
                      aria-label={
                        hasUnloggedDayTasks
                          ? "Existem tarefas cadastradas não logadas"
                          : "Todas as tarefas cadastradas estão logadas"
                      }
                      className={cn(
                        "pointer-events-none absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full text-white ring-2 ring-background",
                        hasUnloggedDayTasks
                          ? "bg-amber-500 dark:bg-amber-400 dark:text-amber-950"
                          : "bg-emerald-600 dark:bg-emerald-500 dark:text-emerald-950"
                      )}
                    >
                      {hasUnloggedDayTasks ? (
                        <TriangleAlert className="size-3.5" />
                      ) : (
                        <Check className="size-3.5" />
                      )}
                    </span>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="h-14 w-full justify-center gap-2 rounded-2xl border-border/80 px-5 text-base"
                  onClick={() => setNoteDialogOpen(true)}
                >
                  <StickyNote className="size-5 shrink-0" />
                  <div className="flex flex-col items-start">
                    <span className="text-sm font-semibold leading-none">
                      Anotação do dia
                    </span>
                    <span className="mt-1 text-[0.7rem] font-normal text-muted-foreground">
                      {activeNote ? "Editar anotação" : "Adicionar anotação"}
                    </span>
                  </div>
                </Button>
              </div>

              <Separator className="w-full max-w-2xl" />

              <Button
                asChild
                variant="secondary"
                className="h-14 w-full max-w-2xl justify-between rounded-2xl px-5 text-base shadow-sm"
              >
                <Link to="/history">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="size-5 shrink-0 text-muted-foreground" />
                    <div className="flex flex-col items-start">
                      <span className="text-sm font-semibold leading-none">
                        Encerrar workday
                      </span>
                      <span className="mt-1 text-[0.7rem] font-normal text-muted-foreground">
                        Finalizar e ver resumo da semana
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <PunchDrawer
        open={punchDrawerOpen}
        onOpenChange={setPunchDrawerOpen}
        activeDayKey={selectedDayKey}
        selectedDate={selectedDate}
        vacations={vacations}
      />

      <TasksDrawer
        open={tasksDrawerOpen}
        onOpenChange={setTasksDrawerOpen}
        activeDayKey={selectedDayKey}
        selectedDate={selectedDate}
        vacations={vacations}
      />

      <VacationDrawer
        open={vacationDrawerOpen}
        onOpenChange={setVacationDrawerOpen}
      />

      <DayNoteDialog
        open={noteDialogOpen}
        onOpenChange={setNoteDialogOpen}
        date={selectedDate}
        note={activeNote}
        isLoading={dayNotesLoading}
        onSave={(content) => saveNote(selectedDayKey, content).then(() => undefined)}
      />

      <FixedNoteDialog
        open={fixedNoteDialogOpen}
        onOpenChange={setFixedNoteDialogOpen}
        isLoading={fixedNotesLoading}
      />
    </div>
  )
}

type VacationDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function VacationDrawer({
  open,
  onOpenChange,
}: VacationDrawerProps) {
  const { vacations, addVacation, updateVacation, removeVacation } = useVacations()
  const { toast } = useToast()
  const [initDate, setInitDate] = React.useState<Date | undefined>(undefined)
  const [endDate, setEndDate] = React.useState<Date | undefined>(undefined)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  function handleReset() {
    setInitDate(undefined)
    setEndDate(undefined)
    setEditingId(null)
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      handleReset()
    }
    onOpenChange(next)
  }

  function startEdit(vacation: import("@/lib/time-tracking").Vacation) {
    setEditingId(vacation.id)
    setInitDate(dayjs(vacation.initDate).toDate())
    setEndDate(dayjs(vacation.endDate).toDate())
  }

  async function handleSave() {
    if (!initDate || !endDate) {
      toast({
        title: "Datas obrigatórias",
        description: "Informe a data inicial e final das férias.",
        variant: "error",
      })
      return
    }

    const initDateKey = getDayKey(initDate)
    const endDateKey = getDayKey(endDate)

    if (dayjs(initDate).isAfter(dayjs(endDate))) {
      toast({
        title: "Data inválida",
        description: "A data inicial deve ser anterior ou igual à data final.",
        variant: "error",
      })
      return
    }

    if (hasVacationOverlap(vacations, initDateKey, endDateKey, editingId ?? undefined)) {
      toast({
        title: "Período conflitante",
        description: "Já existe um registro de férias dentro deste intervalo.",
        variant: "error",
      })
      return
    }

    try {
      setSubmitting(true)
      if (editingId) {
        await updateVacation({
          id: editingId,
          initDate: initDateKey,
          endDate: endDateKey,
        })
        toast({
          title: "Sucesso!",
          description: "Período de férias atualizado com sucesso.",
          variant: "success",
        })
      } else {
        await addVacation({
          initDate: initDateKey,
          endDate: endDateKey,
        })
        toast({
          title: "Sucesso!",
          description: "Período de férias cadastrado com sucesso.",
          variant: "success",
        })
      }
      handleReset()
    } catch {
      toast({
        title: "Não foi possível salvar",
        description: "Tente novamente.",
        variant: "error",
      })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: string) {
    try {
      if (editingId === id) {
        handleReset()
      }
      await removeVacation(id)
      toast({
        title: "Sucesso!",
        description: "Período de férias removido.",
        variant: "success",
      })
    } catch {
      toast({
        title: "Não foi possível remover",
        description: "Tente novamente.",
        variant: "error",
      })
    }
  }

  const labelClassName = "text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground"

  return (
    <Drawer.Root open={open} onOpenChange={handleOpenChange}>
      <DrawerContent side="bottom" className="p-0">
        <div className="mx-auto mt-3 h-1.5 w-14 shrink-0 rounded-full bg-muted" />
        <div className="flex h-16 shrink-0 items-center justify-between border-b px-5 pt-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <PlaneTakeoff className="size-4 text-primary" />
              <span className="text-sm font-semibold tracking-tight">
                Gerenciar férias
              </span>
            </div>
            <div className="text-xs text-muted-foreground">
              {editingId ? "Editando período de férias" : "Cadastre, consulte e edite períodos de férias"}
            </div>
          </div>
          <Drawer.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-xl"
            >
              <span className="sr-only">Fechar</span>
              <X className="size-4" />
            </Button>
          </Drawer.Close>
        </div>

        <div className="space-y-6 p-5 pb-10">
          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold tracking-tight text-muted-foreground">
                {editingId ? "EDITAR PERÍODO" : "NOVO PERÍODO"}
              </h3>
              <p className="text-xs text-muted-foreground">
                Defina o intervalo de datas das férias.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className={labelClassName}>Data inicial</span>
                <DatePicker
                  value={initDate}
                  onChange={setInitDate}
                  className="h-11 w-full rounded-2xl"
                />
              </div>
              <div className="space-y-1.5">
                <span className={labelClassName}>Data final</span>
                <DatePicker
                  value={endDate}
                  onChange={setEndDate}
                  className="h-11 w-full rounded-2xl"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {editingId ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 w-full rounded-2xl px-5 sm:w-auto"
                  onClick={handleReset}
                >
                  <X className="size-4" />
                  Cancelar edição
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full rounded-2xl px-5 sm:w-auto"
                  onClick={handleReset}
                >
                  Limpar
                </Button>
              )}
              <Button
                type="button"
                className="h-11 w-full rounded-2xl px-5 sm:w-auto"
                onClick={() => void handleSave()}
                disabled={submitting}
              >
                <Check className="size-4" />
                {editingId ? "Atualizar férias" : "Salvar férias"}
              </Button>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold tracking-tight text-muted-foreground">
                PERÍODOS CADASTRADOS
              </h3>
              <p className="text-xs text-muted-foreground">
                Histórico de férias registradas.
              </p>
            </div>

            {vacations.length === 0 ? (
              <div className="rounded-2xl border border-border/60 bg-card p-5 text-sm text-muted-foreground">
                Nenhum período de férias cadastrado.
              </div>
            ) : (
              <ul className="grid gap-3">
                {vacations.map((vacation) => {
                  const init = dayjs(vacation.initDate).toDate()
                  const end = dayjs(vacation.endDate).toDate()
                  const days = getDayKeysInRange(init, end).length
                  const isEditing = editingId === vacation.id
                  return (
                    <li key={vacation.id}>
                      <Card
                        className={cn(
                          "overflow-hidden border-border/70 bg-card/90",
                          isEditing &&
                            "ring-2 ring-purple-500/40 border-purple-400/60"
                        )}
                      >
                        <CardContent className="flex items-center justify-between gap-3 p-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
                                <PlaneTakeoff className="size-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                  {isEditing ? "Editando" : "Período"}
                                </div>
                                <div className="mt-1 text-base font-semibold tracking-tight">
                                  {dayjs(init).format("DD/MM/YYYY")} —{" "}
                                  {dayjs(end).format("DD/MM/YYYY")}
                                </div>
                              </div>
                              <Badge className="rounded-full bg-purple-500/15 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400">
                                {days} dia{days !== 1 ? "s" : ""}
                              </Badge>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              variant={isEditing ? "secondary" : "ghost"}
                              size="icon-sm"
                              className="rounded-xl text-purple-600 hover:text-purple-600 dark:text-purple-400"
                              aria-label={isEditing ? "Editando" : "Editar férias"}
                              onClick={() => startEdit(vacation)}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <ConfirmDialog
                              title="Remover férias?"
                              description="Esta ação não pode ser desfeita."
                              confirmLabel="Remover"
                              onConfirm={() => void handleDelete(vacation.id)}
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="shrink-0 rounded-xl text-destructive hover:text-destructive"
                                aria-label="Excluir férias"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            </ConfirmDialog>
                          </div>
                        </CardContent>
                      </Card>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer.Root>
  )
}

type PunchDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  activeDayKey: string
  selectedDate: Date
  vacations: import("@/lib/time-tracking").Vacation[]
}

function PunchDrawer({
  open,
  onOpenChange,
  activeDayKey,
  selectedDate,
  vacations,
}: PunchDrawerProps) {
  const dayIsVacation = isDayInVacation(vacations, activeDayKey)
  const { records, addRecord, removeRecord, updateRecord } = usePunchRecords()
  const dayIsHoliday = hasHolidayRecordForDay(records, activeDayKey)
  const { toast } = useToast()
  const [now, setNow] = React.useState(() => new Date())
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [draftType, setDraftType] = React.useState<"in" | "out" | "holiday">("in")
  const [draftDate, setDraftDate] = React.useState<Date>(() => new Date())
  const [draftTime, setDraftTime] = React.useState("00:00")
  const [isManualOpen, setIsManualOpen] = React.useState(false)
  const [manualTime, setManualTime] = React.useState("")

  React.useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  const dayDate = parseDayKey(activeDayKey) ?? selectedDate
  const isToday = activeDayKey === getDayKey(now)

  const todayRecords = getRecordsForDay(records, activeDayKey).sort((a, b) =>
    a.timestamp < b.timestamp ? -1 : 1
  )

  const totalWorkedMinutes = isToday
    ? getWorkedMinutesForDay(records, activeDayKey, now)
    : getWorkedMinutesForDayClosed(records, activeDayKey)
  const totalWorkedMinutesClosed = getWorkedMinutesForDayClosed(
    records,
    activeDayKey
  )
  const targetWorkedMinutes = 8 * 60
  const firstEntryRecord = todayRecords.find((r) => r.type === "in")
  const lastRecord = todayRecords.at(-1)
  const nextType = lastRecord?.type === "in" ? "out" : "in"
  const selectedWeekday = formatDateWithWeekday(dayDate).split(",")[0] ?? ""
  const selectedDateLabel = dayjs(dayDate).format("DD/MM/YYYY")

  const suggestedLastPunch = React.useMemo(() => {
    if (todayRecords.length === 0) return "Inicie uma entrada"
    if (totalWorkedMinutes >= targetWorkedMinutes) return "Meta atingida"
    if (!firstEntryRecord) return "Inicie uma entrada"
    if (lastRecord?.type !== "in") return "Abra uma entrada"

    const remainingWorkedMinutes = Math.max(
      0,
      targetWorkedMinutes - totalWorkedMinutesClosed
    )
    const suggestedTime = dayjs(new Date(lastRecord.timestamp))
      .second(0)
      .millisecond(0)
      .add(remainingWorkedMinutes, "minute")
      .toDate()

    return formatClockTime(suggestedTime)
  }, [
    firstEntryRecord,
    lastRecord,
    targetWorkedMinutes,
    totalWorkedMinutesClosed,
    todayRecords,
    totalWorkedMinutes,
  ])

  function startEdit(id: string) {
    const record = records.find((item) => item.id === id)
    if (!record) return
    setEditingId(id)
    setDraftType(record.type)
    setDraftDate(dayjs(record.timestamp).startOf("day").toDate())
    setDraftTime(dayjs(record.timestamp).format("HH:mm"))
  }

  function cancelEdit() {
    setEditingId(null)
  }

  function handleEditKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return
    event.preventDefault()
    void saveEdit()
  }

  async function saveEdit() {
    if (!editingId) return
    const record = records.find((item) => item.id === editingId)
    if (!record) return
    const isHoliday = draftType === "holiday"
    const dayKey = getDayKey(new Date(record.timestamp))

    if (isHoliday && hasHolidayRecordForDay(records, dayKey, editingId)) {
      toast({
        title: "Não permitido",
        description: "Esse dia já possui um feriado cadastrado.",
        variant: "error",
      })
      return
    }

    const time = parseTimeInput(draftTime)
    if (!isHoliday && !time) return
    const next = isHoliday
      ? dayjs(record.timestamp).startOf("day").toDate()
      : dayjs(record.timestamp)
        .hour(time!.hours)
        .minute(time!.minutes)
        .second(0)
        .millisecond(0)
        .toDate()

    try {
      await updateRecord(editingId, {
        type: draftType,
        timestamp: next.toISOString(),
        holiday: isHoliday,
      })
      toast({
        title: "Sucesso!",
        description: isHoliday
          ? "Feriado atualizado para o dia."
          : `${draftType === "in" ? "Entrada" : "Saída"} atualizada para ${formatClockTime(next)}.`,
        variant: "success",
      })
      setEditingId(null)
    } catch {
      toast({
        title: "Não foi possível atualizar",
        description: "Tente novamente.",
        variant: "error",
      })
    }
  }

  const primaryAction =
    nextType === "out"
      ? {
        label: "Registrar saída",
        Icon: LogOut,
        className:
          "h-12 rounded-2xl bg-rose-500 px-6 text-base text-white shadow-sm hover:bg-rose-600",
      }
      : {
        label: "Registrar entrada",
        Icon: LogIn,
        className:
          "h-12 rounded-2xl bg-emerald-500 px-6 text-base text-white shadow-sm hover:bg-emerald-600",
      }

  async function handleHolidayPunch() {
    const dayKey = getDayKey(dayDate)
    if (hasHolidayRecordForDay(records, dayKey)) {
      toast({
        title: "Não permitido",
        description: "Esse dia já possui um feriado cadastrado.",
        variant: "error",
      })
      return
    }

    const holidayTimestamp = dayjs(dayDate)
      .startOf("day")
      .toDate()

    try {
      await addRecord("holiday", holidayTimestamp)
      toast({
        title: "Sucesso!",
        description: "Feriado registrado para o dia.",
        variant: "success",
      })
    } catch {
      toast({
        title: "Não foi possível registrar",
        description: "Tente novamente.",
        variant: "error",
      })
    }
  }

  async function handleManualPunch() {
    if (hasHolidayRecordForDay(records, getDayKey(dayDate))) {
      toast({
        title: "Não permitido",
        description: "Este dia já possui feriado cadastrado. Não é permitido bater ponto.",
        variant: "error",
      })
      return
    }

    const time = parseTimeInput(manualTime)
    if (!time) {
      toast({
        title: "Horário inválido",
        description: "Informe a hora e o minuto no formato HH:MM.",
        variant: "error",
      })
      return
    }

    const timestamp = dayjs(dayDate)
      .hour(time.hours)
      .minute(time.minutes)
      .second(0)
      .millisecond(0)
      .toDate()

    try {
      await addRecord(nextType, timestamp)
      toast({
        title: "Sucesso!",
        description: `${nextType === "in" ? "Entrada" : "Saída"} registrada às ${formatClockTime(timestamp)}.`,
        variant: "success",
      })
      setManualTime("")
      setIsManualOpen(false)
    } catch {
      toast({
        title: "Não foi possível registrar",
        description: "Tente novamente.",
        variant: "error",
      })
    }
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="left" className="w-[min(24rem,90vw)] p-0">
        <div className="flex h-16 shrink-0 items-center justify-between border-b px-5">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-primary" />
              <span className="text-sm font-semibold tracking-tight">
                Bater ponto
              </span>
            </div>
            <div className="text-xs text-muted-foreground">
              {selectedWeekday} • {selectedDateLabel}
            </div>
          </div>
          <Drawer.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-xl"
            >
              <span className="sr-only">Fechar</span>
              <X className="size-4" />
            </Button>
          </Drawer.Close>
        </div>

        <div className="space-y-6 p-5">
          <div className="rounded-2xl border border-border/60 bg-muted/20 p-4 text-center">
            <div className="flex flex-wrap items-end justify-center gap-x-2 gap-y-1">
              <span className="text-4xl font-light tracking-tight">
                {formatClockTime(now)}
              </span>
              <span className="pb-1.5 text-xl font-light text-muted-foreground">
                {formatSeconds(now)}
              </span>
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              {formatDateWithWeekday(dayDate)}
            </div>
            {dayIsVacation ? (
              <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 text-center dark:border-purple-500/40 dark:bg-purple-500/10">
                <div className="grid size-10 mx-auto place-items-center rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
                  <PlaneTakeoff className="size-5" />
                </div>
                <div className="mt-2 text-sm font-semibold text-purple-700 dark:text-purple-300">
                  Período de férias
                </div>
                <p className="mt-1 text-xs text-purple-600/80 dark:text-purple-300/80">
                  Não é permitido bater ponto ou registrar feriado neste dia.
                </p>
              </div>
            ) : dayIsHoliday ? (
              <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 text-center dark:border-teal-500/40 dark:bg-teal-500/10">
                <div className="grid size-10 mx-auto place-items-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
                  <CalendarX2 className="size-5" />
                </div>
                <div className="mt-2 text-sm font-semibold text-teal-700 dark:text-teal-300">
                  Feriado registrado
                </div>
                <p className="mt-1 text-xs text-teal-600/80 dark:text-teal-300/80">
                  Este dia já está marcado como feriado. Não é permitido bater ponto ou cadastrar novo feriado.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                <Button
                  onClick={async () => {
                    if (hasHolidayRecordForDay(records, getDayKey(dayDate))) {
                      toast({
                        title: "Não permitido",
                        description: "Este dia já possui feriado cadastrado. Não é permitido bater ponto.",
                        variant: "error",
                      })
                      return
                    }
                    const timestamp = isToday
                      ? dayjs(now).second(0).millisecond(0).toDate()
                      : dayjs(dayDate)
                        .hour(now.getHours())
                        .minute(now.getMinutes())
                        .second(0)
                        .millisecond(0)
                        .toDate()
                    try {
                      await addRecord(nextType, timestamp)
                      toast({
                        title: "Sucesso!",
                        description: `${nextType === "in" ? "Entrada" : "Saída"} registrada às ${formatClockTime(timestamp)}.`,
                        variant: "success",
                      })
                    } catch {
                      toast({
                        title: "Não foi possível registrar",
                        description: "Tente novamente.",
                        variant: "error",
                      })
                    }
                  }}
                  className={`${primaryAction.className} w-full justify-center px-5`}
                >
                  <primaryAction.Icon className="size-4" />
                  {primaryAction.label}
                </Button>
                <Button
                  type="button"
                  onClick={() => setIsManualOpen((value) => !value)}
                  variant="outline"
                  className="h-11 w-full justify-center rounded-2xl px-5 text-sm"
                >
                  <Clock className="size-4" />
                  Batida manual
                </Button>
                {isManualOpen ? (
                  <form
                    className="rounded-2xl border border-border/70 bg-muted/30 p-4 text-left"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void handleManualPunch()
                    }}
                  >
                    <div className="flex flex-col gap-3">
                      <label className="space-y-1.5">
                        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                          Hora e minuto
                        </span>
                        <TimeInput
                          value={manualTime}
                          onChange={setManualTime}
                          placeholder="HH:MM"
                          className="h-10 min-w-0 rounded-xl bg-background"
                        />
                      </label>
                      <p className="text-xs text-muted-foreground">
                        Informe o horário exato para registrar {nextType === "in" ? "a entrada" : "a saída"} do dia selecionado.
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-9 w-full rounded-xl px-3 sm:w-auto"
                          onClick={() => {
                            setIsManualOpen(false)
                            setManualTime("")
                          }}
                        >
                          <X className="size-4" />
                          Cancelar
                        </Button>
                        <Button
                          type="submit"
                          className="h-9 w-full rounded-xl px-3 sm:w-auto"
                          disabled={!parseTimeInput(manualTime)}
                        >
                          <Check className="size-4" />
                          {primaryAction.label}
                        </Button>
                      </div>
                    </div>
                  </form>
                ) : null}
                <Button
                  onClick={handleHolidayPunch}
                  variant="outline"
                  className="h-11 w-full justify-center rounded-2xl px-5 text-sm"
                >
                  <CalendarX2 className="size-4" />
                  Registrar feriado
                </Button>
              </div>
            )}
          </div>

          <div className="grid gap-3">
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Soma de horas trabalhadas
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight">
                {formatDurationMinutes(totalWorkedMinutes)}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Meta do dia: 8h
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Último ponto sugerido
              </div>
              <div className="mt-2 text-xl font-semibold tracking-tight">
                {suggestedLastPunch}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Para fechar 8h no total.
              </p>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold tracking-tight text-muted-foreground">
                REGISTROS DO DIA
              </h3>
              <p className="text-xs text-muted-foreground">
                Histórico das batidas do dia selecionado.
              </p>
            </div>

            {todayRecords.length === 0 ? (
              <div className="rounded-2xl border border-border/60 bg-card p-5 text-sm text-muted-foreground">
                Nenhuma batida registrada.
              </div>
            ) : (
              <ul className="grid gap-3">
                {todayRecords.map((record) => {
                  const isEditing = editingId === record.id
                  const recordDate = new Date(record.timestamp)

                  return (
                    <li key={record.id}>
                      <Card className="overflow-hidden border-border/70 bg-card/90">
                        <CardContent className="p-4">
                          <div className="flex flex-col gap-4">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                              <div className="flex min-w-0 items-start gap-3">
                                <div
                                  className={
                                    record.type === "in"
                                      ? "grid size-10 shrink-0 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                      : record.type === "out"
                                        ? "grid size-10 shrink-0 place-items-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                        : "grid size-10 shrink-0 place-items-center rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400"
                                  }
                                >
                                  {record.type === "in" ? (
                                    <LogIn className="size-4" />
                                  ) : record.type === "out" ? (
                                    <LogOut className="size-4" />
                                  ) : (
                                    <CalendarX2 className="size-4" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                    {record.type === "holiday" ? "Tipo" : "Hora da batida"}
                                  </div>
                                  <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
                                    {record.type === "holiday"
                                      ? "Feriado"
                                      : formatClockTime(recordDate)}
                                  </div>
                                </div>
                              </div>

                              {!isEditing ? (
                                <div className="flex items-center justify-end gap-1 sm:shrink-0">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="rounded-xl"
                                    onClick={() => startEdit(record.id)}
                                    aria-label="Editar"
                                  >
                                    <Pencil className="size-4" />
                                  </Button>
                                  <ConfirmDialog
                                    title="Excluir batida?"
                                    description="Essa ação não pode ser desfeita."
                                    confirmLabel="Excluir"
                                    onConfirm={async () => {
                                      try {
                                        await removeRecord(record.id)
                                        toast({
                                          title: "Sucesso!",
                                          description:
                                            record.type === "holiday"
                                              ? "Feriado excluído do dia."
                                              : `${record.type === "in" ? "Entrada" : "Saída"} excluída das ${formatClockTime(
                                                new Date(record.timestamp)
                                              )}.`,
                                          variant: "success",
                                        })
                                      } catch {
                                        toast({
                                          title: "Não foi possível excluir",
                                          description: "Tente novamente.",
                                          variant: "error",
                                        })
                                      }
                                    }}
                                  >
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      className="rounded-xl text-destructive hover:text-destructive"
                                      aria-label="Excluir"
                                    >
                                      <Trash2 className="size-4" />
                                    </Button>
                                  </ConfirmDialog>
                                </div>
                              ) : null}
                            </div>

                            {isEditing ? (
                              <form
                                className="rounded-2xl border border-border/70 bg-muted/30 p-4"
                                onSubmit={(event) => {
                                  event.preventDefault()
                                  saveEdit()
                                }}
                              >
                                <div className="flex flex-col gap-4">
                                  <div className="grid grid-cols-1 gap-3">
                                    <label className="min-w-0 space-y-1.5">
                                      <span className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                        Data
                                      </span>
                                      <Input
                                        value={formatDateLong(draftDate)}
                                        readOnly
                                        disabled
                                        onKeyDown={handleEditKeyDown}
                                        className="h-10 min-w-0 rounded-xl bg-background"
                                      />
                                    </label>

                                    <label className="min-w-0 space-y-1.5">
                                      <span className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                        Hora
                                      </span>
                                      <TimeInput
                                        value={draftTime}
                                        onChange={setDraftTime}
                                        onKeyDown={handleEditKeyDown}
                                        placeholder="HH:MM"
                                        disabled={draftType === "holiday"}
                                        className="h-10 min-w-0 rounded-xl bg-background"
                                      />
                                    </label>
                                  </div>

                                  <div className="flex flex-col gap-3 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
                                    <p className="text-xs text-muted-foreground">
                                      {draftType === "holiday"
                                        ? "Registro de feriado não contabiliza horas."
                                        : "Pressione Enter em data ou hora para salvar."}
                                    </p>
                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        className="h-9 w-full rounded-xl px-3 sm:w-auto"
                                        onClick={cancelEdit}
                                      >
                                        <X className="size-4" />
                                        Cancelar
                                      </Button>
                                      <Button
                                        type="submit"
                                        className="h-9 w-full rounded-xl px-3 sm:w-auto"
                                        disabled={draftType !== "holiday" && !parseTimeInput(draftTime)}
                                      >
                                        <Check className="size-4" />
                                        Salvar
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              </form>
                            ) : (
                              <div className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                                {record.type === "in"
                                  ? "Batida de entrada registrada"
                                  : record.type === "out"
                                    ? "Batida de saída registrada"
                                    : "Feriado registrado"}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer.Root>
  )
}

type TasksDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  activeDayKey: string
  selectedDate: Date
  vacations: import("@/lib/time-tracking").Vacation[]
}

function TasksDrawer({
  open,
  onOpenChange,
  activeDayKey,
  selectedDate,
  vacations,
}: TasksDrawerProps) {
  const dayIsVacation = isDayInVacation(vacations, activeDayKey)
  const { entries, addEntry, removeEntry, updateEntry } = useTaskEntries()
  const { projects, addProject } = useProjects()
  const { toast } = useToast()
  const [taskDialogOpen, setTaskDialogOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [isCreatingProject, setIsCreatingProject] = React.useState(false)
  const [newProjectName, setNewProjectName] = React.useState("")
  const [isSavingProject, setIsSavingProject] = React.useState(false)
  const [query, setQuery] = React.useState("")

  const activeDate = parseDayKey(activeDayKey) ?? selectedDate
  const activeEntries = React.useMemo(
    () => entries.filter((entry) => entry.date === activeDayKey),
    [activeDayKey, entries]
  )

  const projectOptions = React.useMemo(
    () =>
      [
        ...new Set([
          ...projects.map((project) => project.name),
          ...entries.map((entry) => entry.project.trim()),
        ]),
      ]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [entries, projects]
  )

  const form = useForm<CreateTaskValues>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      description: "",
      project: projectOptions[0] ?? "",
      date: activeDate ?? new Date(),
      duration: "",
      logged: false,
      jiraIssueKey: "",
      branchName: "",
    },
  })

  React.useEffect(() => {
    if (form.getValues("project")) return
    if (!projectOptions[0]) return
    form.setValue("project", projectOptions[0], { shouldValidate: true })
  }, [form, projectOptions])

  function openCreate() {
    setEditingId(null)
    setIsCreatingProject(false)
    setNewProjectName("")
    form.reset({
      description: "",
      project: projectOptions[0] ?? "",
      date: activeDate ?? new Date(),
      duration: "",
      logged: false,
      jiraIssueKey: "",
      branchName: "",
      jiraUrl: "",
    })
    setTaskDialogOpen(true)
  }

  function openEdit(id: string) {
    const entry = entries.find((item) => item.id === id)
    if (!entry) return
    const occurredDate = dayjs(entry.date, "YYYY-MM-DD").toDate()
    const hours = Math.floor(entry.durationMinutes / 60)
    const minutes = entry.durationMinutes % 60
    const duration = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`

    setEditingId(id)
    setIsCreatingProject(false)
    setNewProjectName("")
    form.reset({
      description: entry.description,
      project: entry.project,
      date: occurredDate,
      duration,
      logged: entry.logged ?? false,
      jiraIssueKey: entry.jiraIssueKey ?? "",
      branchName: entry.branchName ?? "",
      jiraUrl: entry.jiraUrl ?? "",
    })
    setTaskDialogOpen(true)
  }

  async function handleCreateProject() {
    const normalizedName = newProjectName.trim()
    if (!normalizedName) {
      toast({
        title: "Informe o nome do projeto",
        description: "Digite um nome para criar o projeto.",
        variant: "error",
      })
      return
    }

    setIsSavingProject(true)
    try {
      const saved = await addProject(normalizedName)
      form.setValue("project", saved.name, {
        shouldValidate: true,
        shouldDirty: true,
      })
      setNewProjectName("")
      setIsCreatingProject(false)
      toast({
        title: "Sucesso!",
        description: `Projeto "${saved.name}" foi criado.`,
        variant: "success",
      })
    } catch {
      toast({
        title: "Não foi possível criar o projeto",
        description: "Tente novamente.",
        variant: "error",
      })
    } finally {
      setIsSavingProject(false)
    }
  }

  const filteredEntries = React.useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return activeEntries

    return activeEntries.filter((entry) => {
      const description = entry.description.toLocaleLowerCase()
      const project = entry.project.toLocaleLowerCase()
      return description.includes(normalizedQuery) || project.includes(normalizedQuery)
    })
  }, [activeEntries, query])

  const groups = React.useMemo(
    () => groupTasksByDate(filteredEntries),
    [filteredEntries]
  )

  const groupMinutes = groups.reduce(
    (acc, g) => acc + getMinutesForDate(filteredEntries, g.date),
    0
  )

  const handleCopyDescription = React.useCallback(
    async (description: string) => {
      const text = getTaskDescriptionText(description)
      if (!text) return

      try {
        await copyToClipboard(text)
        toast({
          title: "Sucesso!",
          description: "Descrição copiada para a área de transferência.",
          variant: "success",
        })
      } catch {
        toast({
          title: "Não foi possível copiar",
          description: "Tente novamente.",
          variant: "error",
        })
      }
    },
    [toast]
  )

  const handleCopyGroupDescriptions = React.useCallback(
    async (
      groupEntries: Array<{
        description: string
      }>
    ) => {
      const text = getGroupedDescriptions(groupEntries)
      if (!text) return

      try {
        await copyToClipboard(text)
        toast({
          title: "Sucesso!",
          description: `${groupEntries.length} descrição(ões) copiada(s).`,
          variant: "success",
        })
      } catch {
        toast({
          title: "Não foi possível copiar",
          description: "Tente novamente.",
          variant: "error",
        })
      }
    },
    [toast]
  )

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="right" className="w-[min(32rem,90vw)] p-0">
        <div className="flex h-16 shrink-0 items-center justify-between border-b px-5">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <ListTodo className="size-4 text-primary" />
              <span className="text-sm font-semibold tracking-tight">
                Tarefas e horas logadas
              </span>
            </div>
            <div className="text-xs text-muted-foreground">
              {formatDurationMinutes(groupMinutes)} em {activeEntries.length}{" "}
              tarefa(s)
            </div>
          </div>
          <Drawer.Close asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-xl"
            >
              <span className="sr-only">Fechar</span>
              <X className="size-4" />
            </Button>
          </Drawer.Close>
        </div>

        <div className="space-y-5 p-5">
          {dayIsVacation ? (
            <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 text-center dark:border-purple-500/40 dark:bg-purple-500/10">
              <div className="grid size-10 mx-auto place-items-center rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400">
                <PlaneTakeoff className="size-5" />
              </div>
              <div className="mt-2 text-sm font-semibold text-purple-700 dark:text-purple-300">
                Período de férias
              </div>
              <p className="mt-1 text-xs text-purple-600/80 dark:text-purple-300/80">
                Não é permitido cadastrar ou editar tarefas neste dia.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                className="h-11 w-full rounded-2xl px-5"
                onClick={openCreate}
              >
                <Plus className="size-4" />
                Nova tarefa
              </Button>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  placeholder="Buscar por descrição ou projeto"
                  className="h-11 rounded-2xl pl-10"
                />
              </div>
              {query.trim() ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full rounded-2xl px-4"
                  onClick={() => setQuery("")}
                >
                  Limpar
                </Button>
              ) : null}
            </div>
          )}

          {groups.length === 0 ? (
            <div className="rounded-2xl border border-border/60 bg-card p-6 text-sm text-muted-foreground">
              Nenhuma tarefa encontrada.
            </div>
          ) : (
            <div className="space-y-5">
              {groups.map((group) => {
                const groupDate = dayjs(group.date).toDate()
                const gMinutes = getMinutesForDate(filteredEntries, group.date)

                return (
                  <section key={group.date} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-sm font-medium text-muted-foreground">
                        {formatDateWithWeekday(groupDate).split(",")[1]?.trim()}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="rounded-xl"
                          onClick={() =>
                            handleCopyGroupDescriptions(group.entries)
                          }
                        >
                          <Copy className="size-3.5" />
                          Copiar todas
                        </Button>
                        <div className="text-sm font-medium text-primary">
                          {formatDurationMinutes(gMinutes)} total
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {group.entries.map((entry) => {
                        const jiraBadge = entry.jiraIssueKey ? (
                          <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-300">
                            {entry.jiraIssueKey}
                          </Badge>
                        ) : null

                        const branchBadge = entry.branchName ? (
                          <Badge className="max-w-full whitespace-normal break-all bg-muted font-mono text-muted-foreground">
                            {entry.branchName}
                          </Badge>
                        ) : null

                        const jiraLink = entry.jiraUrl ? (
                          <a
                            href={entry.jiraUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
                          >
                            <ExternalLink className="size-3.5" />
                            Acessar o Jira
                          </a>
                        ) : null

                        return (
                          <Card
                            key={entry.id}
                            className="overflow-hidden border-border/70"
                          >
                            <CardContent className="space-y-4 p-5">
                              <div className="min-w-0 space-y-2">
                                <div className="wrap-break-word text-sm font-semibold">
                                  {entry.description}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge className="bg-primary/10 text-primary">
                                    {entry.project}
                                  </Badge>
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <Clock className="size-3.5" />
                                    {dayjs(entry.date, "YYYY-MM-DD").format(
                                      "DD/MM"
                                    )}
                                  </div>
                                </div>
                                {jiraBadge || branchBadge || jiraLink ? (
                                  <div className="flex flex-wrap items-center gap-2">
                                    {jiraBadge}
                                    {branchBadge}
                                    {jiraLink}
                                  </div>
                                ) : null}
                              </div>

                              <div className="flex flex-nowrap items-center justify-end gap-2 border-t border-border/60 pt-3">
                                <div className="inline-flex shrink-0 items-center gap-2 rounded-full bg-muted px-3 py-1 text-sm font-medium">
                                  <Clock className="size-4 text-muted-foreground" />
                                  {formatDurationMinutes(entry.durationMinutes)}
                                </div>

                                <div className="inline-flex shrink-0 items-center gap-2 rounded-full bg-muted px-3 py-1 text-sm font-medium">
                                  <span className="text-xs text-muted-foreground">
                                    Logado
                                  </span>
                                  <Switch
                                    checked={entry.logged}
                                    onCheckedChange={async (checked) => {
                                      try {
                                        await updateEntry(entry.id, {
                                          logged: checked,
                                        })
                                        toast({
                                          title: "Sucesso!",
                                          description: checked
                                            ? "Tarefa marcada como logada."
                                            : "Tarefa desmarcada como logada.",
                                          variant: "success",
                                        })
                                      } catch {
                                        toast({
                                          title: "Não foi possível atualizar",
                                          description: "Tente novamente.",
                                          variant: "error",
                                        })
                                      }
                                    }}
                                  />
                                </div>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="shrink-0 rounded-xl"
                                  onClick={() =>
                                    handleCopyDescription(entry.description)
                                  }
                                  aria-label="Copiar descrição"
                                >
                                  <Copy className="size-4" />
                                </Button>

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="shrink-0 rounded-xl"
                                  onClick={() => openEdit(entry.id)}
                                  aria-label="Editar"
                                >
                                  <Pencil className="size-4" />
                                </Button>

                                <ConfirmDialog
                                  title="Excluir tarefa?"
                                  description="Esta ação não pode ser desfeita."
                                  confirmLabel="Excluir"
                                  onConfirm={async () => {
                                    try {
                                      await removeEntry(entry.id)
                                      toast({
                                        title: "Sucesso!",
                                        description: "A tarefa foi excluída.",
                                        variant: "success",
                                      })
                                    } catch {
                                      toast({
                                        title: "Não foi possível excluir",
                                        description: "Tente novamente.",
                                        variant: "error",
                                      })
                                    }
                                  }}
                                >
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="shrink-0 rounded-xl text-destructive hover:text-destructive"
                                    aria-label="Excluir"
                                  >
                                    <Trash2 className="size-4" />
                                  </Button>
                                </ConfirmDialog>
                              </div>
                            </CardContent>
                          </Card>
                        )
                      })}
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>

        <Dialog.Root open={taskDialogOpen} onOpenChange={setTaskDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingId ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
              <DialogDescription>
                Escolha projeto, data e duração.
              </DialogDescription>
            </DialogHeader>

            <Form {...form}>
              <form
                className="mt-4 space-y-4"
                onSubmit={form.handleSubmit(async (values) => {
                  const durationMinutes = durationToMinutes(values.duration)
                  if (durationMinutes <= 0) {
                    form.setError("duration", {
                      type: "validate",
                      message: "Duração deve ser > 00:00",
                    })
                    return
                  }

                  const time = parseTimeInput(values.duration)
                  if (!time) {
                    form.setError("duration", {
                      type: "validate",
                      message: "Use HH:MM",
                    })
                    return
                  }

                  const occurredAt = dayjs(values.date)
                    .hour(0)
                    .minute(0)
                    .second(0)
                    .millisecond(0)
                    .toDate()
                  const payload = {
                    description: values.description.trim(),
                    project: values.project.trim(),
                    occurredAt: occurredAt.toISOString(),
                    date: getDayKey(occurredAt),
                    durationMinutes,
                    logged: Boolean(values.logged),
                    jiraIssueKey: (values.jiraIssueKey ?? "").trim(),
                    branchName: (values.branchName ?? "").trim(),
                    jiraUrl: (values.jiraUrl ?? "").trim(),
                  }

                  if (editingId) {
                    try {
                      await updateEntry(editingId, payload)
                      toast({
                        title: "Sucesso!",
                        description: "A tarefa foi atualizada.",
                        variant: "success",
                      })
                    } catch {
                      toast({
                        title: "Não foi possível atualizar",
                        description: "Tente novamente.",
                        variant: "error",
                      })
                      return
                    }
                  } else {
                    try {
                      await addEntry(payload)
                      toast({
                        title: "Sucesso!",
                        description: "A tarefa foi cadastrada.",
                        variant: "success",
                      })
                    } catch {
                      toast({
                        title: "Não foi possível criar",
                        description: "Tente novamente.",
                        variant: "error",
                      })
                      return
                    }
                  }

                  setTaskDialogOpen(false)
                })}
              >
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Descrição</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Ex.: Atualizar layout do dashboard"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="project"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Projeto</FormLabel>
                      <FormControl>
                        <Select.Root
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione um projeto" />
                          </SelectTrigger>
                          <SelectContent>
                            {projectOptions.map((project) => (
                              <SelectItem key={project} value={project}>
                                {project}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select.Root>
                      </FormControl>
                      <div className="mt-3 space-y-3 rounded-2xl border border-dashed border-border p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-sm text-muted-foreground">
                            Não encontrou o projeto?
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setIsCreatingProject((current) => !current)
                            }
                          >
                            <Plus className="size-4" />
                            {isCreatingProject ? "Cancelar" : "Criar projeto"}
                          </Button>
                        </div>

                        {isCreatingProject ? (
                          <div className="flex flex-col gap-3 sm:flex-row">
                            <Input
                              value={newProjectName}
                              onChange={(event) =>
                                setNewProjectName(event.target.value)
                              }
                              placeholder="Nome do projeto"
                              className="h-11 rounded-2xl"
                              onKeyDown={(event) => {
                                if (event.key !== "Enter") return
                                event.preventDefault()
                                void handleCreateProject()
                              }}
                            />
                            <Button
                              type="button"
                              className="h-11 rounded-2xl px-5"
                              onClick={() => void handleCreateProject()}
                              disabled={isSavingProject}
                            >
                              Salvar
                            </Button>
                          </div>
                        ) : null}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex flex-col gap-4 sm:flex-row">
                  <FormField
                    control={form.control}
                    name="date"
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormLabel>Data</FormLabel>
                        <FormControl>
                          <DatePicker
                            value={field.value}
                            onChange={field.onChange}
                            className="h-11 rounded-2xl"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="duration"
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormLabel>Tempo gasto</FormLabel>
                        <FormControl>
                          <TimeInput
                            value={field.value}
                            onChange={field.onChange}
                            placeholder="HH:MM"
                            className="h-11 rounded-2xl"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="logged"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4 rounded-2xl border border-input p-4">
                      <div className="space-y-0.5">
                        <FormLabel>Registrado</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Já registrado no Jira
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value ?? false}
                          onCheckedChange={(checked) => {
                            field.onChange(checked)
                          }}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="jiraIssueKey"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Issue do Jira</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Ex.: ABC-123"
                          className="h-11 rounded-2xl"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="jiraUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Link do Jira</FormLabel>
                      <FormControl>
                        <Input
                          type="url"
                          inputMode="url"
                          placeholder="Ex.: https://empresa.atlassian.net/browse/ABC-123"
                          className="h-11 rounded-2xl"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="branchName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Branch</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Ex.: feature/ABC-123-task-logging"
                          className="h-11 rounded-2xl"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 rounded-2xl px-4"
                    onClick={() => setTaskDialogOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" className="h-10 rounded-2xl px-5">
                    Salvar
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog.Root>
      </DrawerContent>
    </Drawer.Root>
  )
}

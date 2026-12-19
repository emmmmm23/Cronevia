// Weekly planner spreads, the notes board and trip expenses, with the pure rules they share.

export interface PlannerTask { id: string; text: string; done: boolean }
export interface PlannerWeek {
  user_id: string
  week_start: string
  focus: string
  /** Monday first, seven lists of tasks. */
  days: PlannerTask[][]
  goals: PlannerTask[]
  notes: string
  created_at?: string
  updated_at?: string
}

export const noteStyles = ['index', 'sticky', 'ticket'] as const
export const noteColors = ['cream', 'rose', 'sage', 'sky', 'ochre'] as const
export type NoteStyle = typeof noteStyles[number]
export type NoteColor = typeof noteColors[number]
export interface NotebookNote {
  id: string
  user_id: string
  title: string
  body: string
  style: NoteStyle
  color: NoteColor
  pinned: boolean
  tags: string[]
  created_at: string
  updated_at: string
}

export const expenseCategories = [
  { id: 'stay', label: 'Stay', mark: '⌂' },
  { id: 'transport', label: 'Transport', mark: '✈' },
  { id: 'food', label: 'Food & drink', mark: '☕' },
  { id: 'activities', label: 'Activities', mark: '✦' },
  { id: 'shopping', label: 'Shopping', mark: '✿' },
  { id: 'other', label: 'Other', mark: '•' },
] as const
export type ExpenseCategory = typeof expenseCategories[number]['id']
export interface TripExpense {
  id: string
  user_id: string
  trip_id: string
  label: string
  category: ExpenseCategory
  amount: number
  spent_on: string | null
  note: string
  created_at: string
  updated_at: string
}

export const limits = { focus: 300, task: 200, tasksPerDay: 30, goals: 20, notes: 4000, noteTitle: 120, noteBody: 4000, tags: 10, tag: 30, expenseLabel: 200, expenseNote: 500 }

const pad = (n: number) => String(n).padStart(2, '0')
/** A calendar date as YYYY-MM-DD in local time. */
export function isoDate(date: Date) { return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` }
/** Parses YYYY-MM-DD as a local calendar date (never shifted by time zone). */
export function parseDate(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}
/** Monday of the week that contains the date. */
export function weekStart(date: Date | string) {
  const day = typeof date === 'string' ? parseDate(date) : new Date(date.getFullYear(), date.getMonth(), date.getDate())
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7))
  return isoDate(day)
}
export function addDays(value: string, count: number) {
  const day = parseDate(value)
  day.setDate(day.getDate() + count)
  return isoDate(day)
}
export function weekDates(start: string) { return Array.from({ length: 7 }, (_, n) => addDays(start, n)) }
/** "14 – 20 December 2026", or across months "28 December – 3 January 2027". */
export function weekRange(start: string, locale = 'en-GB') {
  const a = parseDate(start), b = parseDate(addDays(start, 6))
  const month = (d: Date) => d.toLocaleDateString(locale, { month: 'long' })
  if (a.getFullYear() !== b.getFullYear()) return `${a.getDate()} ${month(a)} ${a.getFullYear()} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
  if (a.getMonth() !== b.getMonth()) return `${a.getDate()} ${month(a)} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
  return `${a.getDate()} – ${b.getDate()} ${month(b)} ${b.getFullYear()}`
}
/** ISO-8601 week number, printed on the planner like a ledger folio. */
export function weekNumber(start: string) {
  const d = parseDate(start)
  d.setDate(d.getDate() + 3) // Thursday of this ISO week decides its year.
  const firstThursday = new Date(d.getFullYear(), 0, 4)
  firstThursday.setDate(firstThursday.getDate() + 3 - ((firstThursday.getDay() + 6) % 7))
  return 1 + Math.round((d.getTime() - firstThursday.getTime()) / 604800000)
}
export function emptyWeek(userId: string, start: string): PlannerWeek {
  return { user_id: userId, week_start: start, focus: '', days: Array.from({ length: 7 }, () => []), goals: [], notes: '' }
}
/** Accepts whatever the database holds and returns a safe, well-formed week. */
export function normalizeWeek(row: Partial<PlannerWeek> & { user_id: string; week_start: string }): PlannerWeek {
  const tasks = (list: unknown): PlannerTask[] => Array.isArray(list)
    ? list.filter(t => t && typeof t === 'object' && typeof (t as PlannerTask).text === 'string')
      .map(t => ({ id: String((t as PlannerTask).id || crypto.randomUUID()), text: (t as PlannerTask).text, done: !!(t as PlannerTask).done }))
    : []
  const days = Array.from({ length: 7 }, (_, n) => tasks(Array.isArray(row.days) ? row.days[n] : []))
  return { ...emptyWeek(row.user_id, row.week_start), ...row, focus: row.focus || '', notes: row.notes || '', days, goals: tasks(row.goals) }
}
export function weekProgress(week: PlannerWeek) {
  const all = [...week.days.flat(), ...week.goals]
  return { done: all.filter(t => t.done).length, total: all.length }
}
/** Unfinished tasks carried into next Monday, as a paper planner's "migrate" arrow. */
export function carryForward(week: PlannerWeek): PlannerTask[] {
  return week.days.flat().filter(t => !t.done).map(t => ({ id: crypto.randomUUID(), text: t.text, done: false }))
}

export function noteMatches(note: NotebookNote, query: string, tag = '') {
  if (tag && !note.tags.includes(tag)) return false
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [note.title, note.body, ...note.tags].some(text => text.toLowerCase().includes(q))
}
/** Pinned first, then most recently changed. */
export function sortNotes(notes: NotebookNote[]) {
  return [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.updated_at || '').localeCompare(a.updated_at || '') || a.id.localeCompare(b.id))
}
export function parseTags(value: string) {
  const seen = new Set<string>()
  for (const raw of value.split(/[,#]/)) {
    const tag = raw.trim().toLowerCase().slice(0, limits.tag)
    if (tag) seen.add(tag)
  }
  return [...seen].slice(0, limits.tags)
}

/** Sums in whole cents so that 0.1 + 0.2 shows as 0.30. */
export function cents(value: number | string | null | undefined) {
  const n = typeof value === 'string' ? Number(value) : value ?? 0
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}
export function budgetSummary(budget: number | string | null | undefined, expenses: Pick<TripExpense, 'amount' | 'category'>[], planned: (number | string | null | undefined)[] = []) {
  const budgetCents = budget === null || budget === undefined || budget === '' ? null : cents(budget)
  const spentCents = expenses.reduce((sum, e) => sum + cents(e.amount), 0)
  const plannedCents = planned.reduce<number>((sum, c) => sum + cents(c), 0)
  const byCategory = expenseCategories.map(c => ({ ...c, cents: expenses.filter(e => e.category === c.id).reduce((s, e) => s + cents(e.amount), 0) })).filter(c => c.cents > 0)
  const remainingCents = budgetCents === null ? null : budgetCents - spentCents
  const ratio = budgetCents ? Math.min(1, spentCents / budgetCents) : 0
  return { budgetCents, spentCents, plannedCents, remainingCents, ratio, over: remainingCents !== null && remainingCents < 0, byCategory }
}
export function money(centsValue: number, currency = 'USD', locale?: string) {
  const code = /^[A-Z]{3}$/.test(currency || '') ? currency : 'USD'
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(centsValue / 100) }
  catch { return `${code} ${(centsValue / 100).toFixed(2)}` }
}
/** Parses "1,250.50" or "42" typed by a person; returns null when it is not a usable amount. */
export function parseAmount(value: string) {
  const clean = value.replace(/[\s,]/g, '')
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null
  const n = Number(clean)
  return n < 10_000_000_000 ? n : null
}

/** The moon's phase for an almanac-style date leaf. Accurate to about a day, which is all a diary needs. */
export function moonPhase(date: Date) {
  const synodic = 29.530588853
  const age = (((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % synodic + synodic) % synodic
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent']
  const marks = ['●', '☽', '◐', '◐', '○', '◑', '◑', '☾']
  const index = Math.floor((age / synodic) * 8 + 0.5) % 8
  return { name: names[index], mark: marks[index], age }
}

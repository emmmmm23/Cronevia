import type { ItineraryItem, TripDay } from '@/types'
import { activityDuration, orderedActivities, timeMinutes } from './tripPlanner'

export type StopTiming = Pick<ItineraryItem, 'id' | 'scheduled_time' | 'end_time' | 'duration_minutes' | 'end_day_offset' | 'title' | 'status'> & { date: string }
const countsTowardDay = (item: Pick<ItineraryItem, 'status'>) => item.status === 'planned' || item.status === 'visited'

/** Use civil minutes in the trip's timezone, including overnight intervals.
 * Keep one example per stop so dense plans don't generate a wall of warnings. */
export function conflictingStops(stops: StopTiming[]) {
  const intervals = stops.flatMap(stop => {
    const duration = activityDuration(stop)
    if (!stop.date || !stop.scheduled_time || !countsTowardDay(stop) || !duration || duration < 0) return []
    const start = Date.parse(stop.date + 'T00:00:00Z') / 60000 + timeMinutes(stop.scheduled_time)
    return Number.isFinite(start) ? [{ start, end: start + duration, stop }] : []
  }).sort((a, b) => a.start - b.start)
  const conflicts = new Map<string, StopTiming>()
  let latest: typeof intervals[number] | undefined
  for (const current of intervals) {
    if (latest && latest.end > current.start) {
      if (!conflicts.has(latest.stop.id)) conflicts.set(latest.stop.id, current.stop)
      conflicts.set(current.stop.id, latest.stop)
    }
    if (!latest || current.end > latest.end) latest = current
  }
  return conflicts
}

export function daySummary(rows: ItineraryItem[]) {
  const active = rows.filter(countsTowardDay)
  const minutes = active.reduce((sum, row) => sum + Math.max(0, activityDuration(row) || 0), 0)
  const duration = [minutes >= 60 && Math.floor(minutes / 60) + 'h', minutes % 60 && minutes % 60 + 'm'].filter(Boolean).join(' ')
  return {
    duration, total: active.length,
    done: active.filter(row => row.status === 'visited').length,
    flexible: active.filter(row => !row.scheduled_time).length,
  }
}

export function datedStops(items: ItineraryItem[], days: TripDay[]): StopTiming[] {
  const dates = new Map(days.map(d => [d.id, d.is_ideas ? '' : d.date || '']))
  return items.map(item => ({ ...item, date: dates.get(item.trip_day_id) || '' }))
}

export function itineraryDays(items: ItineraryItem[], days: TripDay[]) {
  const groups = new Map<string, ItineraryItem[]>()
  const dates = new Map(days.map(d => [d.id, d.is_ideas ? '' : d.date || '']))
  for (const item of items) {
    const date = dates.get(item.trip_day_id) || ''
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date)!.push(item)
  }
  return [...groups].sort(([a], [b]) => a && b ? a.localeCompare(b) : a ? -1 : 1).map(([date, rows]) => {
    const ordered = orderedActivities(rows)
    const flexible = ordered.filter(item => !item.scheduled_time)
    const dayIds = new Set(rows.map(item => item.trip_day_id))
    return {
      date, items: ordered, summary: daySummary(rows),
      days: date ? days.filter(day => dayIds.has(day.id)) : [],
      neighbors: new Map(flexible.map((item, i) => [item.id, { prev: flexible[i - 1]?.id, next: flexible[i + 1]?.id }])),
    }
  })
}

export const dayTemplates = {
  'City walk': [
    ['Breakfast at the market', '08:00', '09:00', 'meal'],
    ['Explore the old town', '09:30', '11:00', 'activity'],
    ['Lunch with a local specialty', '12:00', '13:00', 'meal'],
    ['Visit a museum or gallery', '14:00', '15:30', 'activity'],
    ['Write postcards at a café', '16:00', '16:45', 'activity'],
  ],
  'Beach day': [
    ['Sunrise walk', '05:45', '06:30', 'activity'],
    ['Breakfast by the water', '07:00', '08:00', 'meal'],
    ['Swim or snorkel', '08:30', '10:00', 'activity'],
    ['Picnic in the shade', '11:30', '13:00', 'meal'],
    ['Photograph the sunset', '17:00', '18:00', 'activity'],
  ],
  'Travel day': [
    ['Pack and check out', '08:00', '09:00', 'lodging'],
    ['Transfer to the terminal', '09:00', '10:00', 'transport'],
    ['Check in and find the gate', '10:00', '11:00', 'transport'],
    ['Pick up bags and transfer', '', '', 'transport'],
    ['Settle into the room', '', '', 'lodging'],
  ],
  'Work and explore': [
    ['Plan today’s priorities', '08:00', '08:15', 'activity'],
    ['Focus session', '08:30', '10:30', 'activity'],
    ['Walk and coffee break', '10:30', '11:00', 'meal'],
    ['Finish errands and messages', '11:00', '12:00', 'activity'],
    ['Explore a new neighborhood', '14:00', '16:00', 'activity'],
    ['Reflect and plan tomorrow', '18:00', '18:30', 'activity'],
  ],
} as const

export type TemplateName = keyof typeof dayTemplates
export function makeDayDraft(name: TemplateName) {
  return dayTemplates[name].map(([title, scheduled_time, end_time, item_type]) => ({
    id: crypto.randomUUID(), title: String(title), scheduled_time: String(scheduled_time),
    end_time: String(end_time), item_type, selected: true, saved: false,
  }))
}
export type DraftStop = ReturnType<typeof makeDayDraft>[number]

import { describe, expect, it } from 'vitest'
import type { ItineraryItem, TripDay } from '@/types'
import { conflictingStops, datedStops, daySummary, itineraryDays, makeDayDraft } from './itineraryDays'

const day = (id: string, date: string | null, is_ideas = false): TripDay => ({
  id, date, is_ideas, trip_id: 'trip', day_number: 1, title: '', notes: null,
})
const stop = (id: string, values: Partial<ItineraryItem> = {}): ItineraryItem => ({
  id, trip_day_id: 'a', status: 'planned', scheduled_time: '09:00', duration_minutes: 60,
  location_id: null, title: id, description: null, category: 'activity', sort_order: 1,
  converted_to_memory: false, created_at: '', updated_at: '', ...values,
})
const days = [day('a', '2026-10-01'), day('b', '2026-10-02'), day('c', null), day('ideas', null, true)]

describe('itinerary day tools', () => {
  it('keeps named days and flexible ordering intact without mixing unassigned day references', () => {
    const rows = [
      stop('1', { trip_day_id: 'ideas', scheduled_time: null, sort_order: 2 }),
      stop('2', { trip_day_id: 'b' }),
      stop('3', { trip_day_id: 'c', scheduled_time: null }),
      stop('4'), stop('5', { scheduled_time: '07:00' }),
    ]
    const groups = itineraryDays(rows, days)
    expect(groups.map(group => group.date)).toEqual(['2026-10-01', '2026-10-02', ''])
    expect(groups[0].items.map(row => row.id)).toEqual(['5', '4'])
    expect(groups[0].days.map(row => row.id)).toEqual(['a'])
    expect(groups[2].days).toEqual([])
    expect(groups[2].neighbors.get('1')?.prev).toBe('3')
    expect(groups[2].neighbors.get('3')?.next).toBe('1')
    expect(rows[0].trip_day_id).toBe('ideas')
  })

  it('finds overnight and nested conflicts without flagging back-to-back, skipped or undated stops', () => {
    const rows = [
      stop('ferry', { scheduled_time: '23:15', end_day_offset: 1, end_time: '02:00' }),
      stop('taxi', { trip_day_id: 'b', scheduled_time: '00:30' }),
      stop('walk', { trip_day_id: 'b', scheduled_time: '01:45' }),
      stop('cancelled', { status: 'cancelled', scheduled_time: '23:15' }),
      stop('skipped', { status: 'skipped', scheduled_time: '23:15' }),
      stop('secret', { trip_day_id: 'ideas' }), stop('undated', { trip_day_id: 'c' }),
      stop('back-to-back', { trip_day_id: 'b', scheduled_time: '02:45' }),
      stop('no duration', { scheduled_time: '23:15', duration_minutes: null }),
    ]
    const conflicts = conflictingStops(datedStops(rows, days))
    expect([...conflicts.keys()].sort()).toEqual(['ferry', 'taxi', 'walk'])
    expect(conflicts.get('walk')?.title).toBe('ferry')
  })

  it('counts completed and flexible activities and sums durations without cancelled or skipped rows', () => {
    const summary = daySummary([
      stop('done', { status: 'visited', scheduled_time: '23:45', end_time: '01:00', end_day_offset: 1 }),
      stop('flexible', { scheduled_time: null, duration_minutes: 30 }),
      stop('cancelled', { status: 'cancelled' }), stop('skipped', { status: 'skipped' }),
    ])
    expect(summary).toEqual({ done: 1, total: 2, flexible: 1, duration: '1h 45m' })
    expect(daySummary([]).duration).toBe('')
  })

  it('isolates mutable template drafts and gives new plans distinct activity IDs', () => {
    const first = makeDayDraft('City walk')
    first[0].title = 'Local food stall'
    const second = makeDayDraft('City walk')
    expect(second[0].title).toBe('Breakfast at the market')
    expect(new Set([...first, ...second].map(row => row.id)).size).toBe(first.length + second.length)
  })
})

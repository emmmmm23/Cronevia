import { describe, expect, it } from 'vitest'
import { addDays, budgetSummary, carryForward, emptyWeek, money, normalizeWeek, noteMatches, parseAmount, parseTags, sortNotes, weekDates, weekNumber, weekProgress, weekRange, weekStart, type NotebookNote } from './planner-notes'

describe('planner weeks', () => {
  it('anchors every day of a week to its Monday', () => {
    expect(weekStart('2026-12-14')).toBe('2026-12-14')
    expect(weekStart('2026-12-19')).toBe('2026-12-14')
    expect(weekStart('2026-12-20')).toBe('2026-12-14')
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
    expect(weekStart(new Date(2027, 0, 1))).toBe('2026-12-28')
  })
  it('steps across months and years', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04')
    expect(weekDates('2026-12-28')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  })
  it('names the range and ISO week like a ledger', () => {
    expect(weekRange('2026-12-14')).toBe('14 – 20 December 2026')
    expect(weekRange('2026-11-30')).toBe('30 November – 6 December 2026')
    expect(weekRange('2026-12-28')).toBe('28 December 2026 – 3 January 2027')
    expect(weekNumber('2026-12-14')).toBe(51)
    expect(weekNumber('2026-12-28')).toBe(53)
    expect(weekNumber('2027-01-04')).toBe(1)
  })
  it('repairs a malformed stored week instead of crashing', () => {
    const week = normalizeWeek({ user_id: 'u', week_start: '2026-12-14', days: [[{ id: 'a', text: 'Write', done: 1 } as never], null as never, 'x' as never], goals: [{ text: 'Rest' } as never, 5 as never] })
    expect(week.days).toHaveLength(7)
    expect(week.days[0]).toEqual([{ id: 'a', text: 'Write', done: true }])
    expect(week.days[1]).toEqual([])
    expect(week.goals).toHaveLength(1)
    expect(week.goals[0].text).toBe('Rest')
    expect(week.focus).toBe('')
  })
  it('counts progress and carries unfinished tasks forward', () => {
    const week = emptyWeek('u', '2026-12-14')
    week.days[0] = [{ id: '1', text: 'Post letters', done: true }, { id: '2', text: 'Buy stamps', done: false }]
    week.days[4] = [{ id: '3', text: 'Call home', done: false }]
    week.goals = [{ id: '4', text: 'Read', done: true }]
    expect(weekProgress(week)).toEqual({ done: 2, total: 4 })
    const carried = carryForward(week)
    expect(carried.map(t => t.text)).toEqual(['Buy stamps', 'Call home'])
    expect(carried.every(t => !t.done && t.id !== '2' && t.id !== '3')).toBe(true)
  })
})

const note = (over: Partial<NotebookNote>): NotebookNote => ({ id: 'n', user_id: 'u', title: '', body: '', style: 'index', color: 'cream', pinned: false, tags: [], created_at: '2026-01-01', updated_at: '2026-01-01', ...over })
describe('notes board', () => {
  it('searches title, body and tags, and filters by tag', () => {
    const n = note({ title: 'Gift ideas', body: 'Pressed flower bookmark', tags: ['gifts'] })
    expect(noteMatches(n, 'FLOWER')).toBe(true)
    expect(noteMatches(n, 'gift')).toBe(true)
    expect(noteMatches(n, 'train')).toBe(false)
    expect(noteMatches(n, '', 'gifts')).toBe(true)
    expect(noteMatches(n, '', 'recipes')).toBe(false)
  })
  it('puts pinned notes first, then the newest', () => {
    const list = [note({ id: 'a', updated_at: '2026-03-01' }), note({ id: 'b', pinned: true, updated_at: '2026-01-01' }), note({ id: 'c', updated_at: '2026-05-01' })]
    expect(sortNotes(list).map(n => n.id)).toEqual(['b', 'c', 'a'])
  })
  it('cleans typed tags', () => {
    expect(parseTags('Gifts, #recipes,gifts, ,  Travel ')).toEqual(['gifts', 'recipes', 'travel'])
    expect(parseTags(Array.from({ length: 14 }, (_, n) => 't' + n).join(','))).toHaveLength(10)
  })
})

describe('trip budget', () => {
  it('adds money in cents and reports what is left', () => {
    const s = budgetSummary('100', [{ amount: 0.1, category: 'food' }, { amount: 0.2, category: 'food' }, { amount: 40, category: 'stay' }], ['12.50', null])
    expect(s.spentCents).toBe(4030)
    expect(s.remainingCents).toBe(5970)
    expect(s.plannedCents).toBe(1250)
    expect(s.over).toBe(false)
    expect(s.byCategory.map(c => [c.id, c.cents])).toEqual([['stay', 4000], ['food', 30]])
  })
  it('flags spending over budget and handles no budget', () => {
    expect(budgetSummary(10, [{ amount: 12, category: 'other' }]).over).toBe(true)
    expect(budgetSummary(10, [{ amount: 12, category: 'other' }]).ratio).toBe(1)
    const none = budgetSummary(null, [{ amount: 5, category: 'other' }])
    expect(none.budgetCents).toBeNull()
    expect(none.remainingCents).toBeNull()
  })
  it('parses typed amounts strictly', () => {
    expect(parseAmount('1,250.50')).toBe(1250.5)
    expect(parseAmount('42')).toBe(42)
    expect(parseAmount('4.555')).toBeNull()
    expect(parseAmount('-3')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('')).toBeNull()
  })
  it('formats with a fallback for unknown currencies', () => {
    expect(money(123456, 'PHP', 'en-US')).toContain('1,234.56')
    expect(money(500, 'nope', 'en-US')).toBe('$5.00')
  })
})

import { moonPhase } from './planner-notes'
describe('almanac moon', () => {
  it('names known phases', () => {
    expect(moonPhase(new Date(Date.UTC(2024, 0, 11, 12))).name).toBe('New moon')
    expect(moonPhase(new Date(Date.UTC(2024, 0, 25, 18))).name).toBe('Full moon')
    expect(moonPhase(new Date(Date.UTC(2024, 0, 18, 4))).name).toBe('First quarter')
    expect(moonPhase(new Date(Date.UTC(1999, 11, 22, 18))).name).toBe('Full moon')
  })
})

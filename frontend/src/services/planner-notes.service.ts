import { supabase } from '@/lib/supabase'
import { requireUser } from '@/services/supabase-api'
import { normalizeWeek, emptyWeek, type PlannerWeek, type NotebookNote, type TripExpense } from '@/types/planner-notes'

/** A plain message for the page. Drafts on screen are always kept, so a save failure says so. */
export function plannerNotesError(error: unknown, what = 'That change', verb: 'saved' | 'deleted' | 'opened' = 'saved') {
  const message = error && typeof error === 'object' && 'message' in error ? String((error as Error).message) : ''
  const keep = verb === 'saved' ? ' Your draft is still here.' : ''
  if (/schema cache|does not exist|Could not find the table/i.test(message)) return `${what} could not be ${verb} yet: this part of Cronevia is still being set up on the server.${keep}`
  if (verb === 'saved' && /violates check constraint|violates row-level security/i.test(message)) return `${what} could not be saved. Check the details and try again.`
  if (/failed to fetch|network/i.test(message)) return `${what} could not be ${verb} because the connection dropped.${keep} Please try again.`
  return `${what} could not be ${verb}.${keep} Please try again.`
}

export async function loadWeek(start: string): Promise<PlannerWeek> {
  const user = await requireUser()
  const r = await supabase.from('planner_weeks').select('*').eq('user_id', user.id).eq('week_start', start).maybeSingle()
  if (r.error) throw r.error
  return r.data ? normalizeWeek(r.data) : emptyWeek(user.id, start)
}
export async function saveWeek(week: PlannerWeek): Promise<PlannerWeek> {
  const { focus, days, goals, notes, week_start } = week
  const r = await supabase.from('planner_weeks').upsert({ week_start, focus, days, goals, notes }, { onConflict: 'user_id,week_start' }).select().single()
  if (r.error) throw r.error
  return normalizeWeek(r.data)
}

export async function loadNotes(): Promise<NotebookNote[]> {
  const user = await requireUser(), notes: NotebookNote[] = []
  for (let offset = 0; ; offset += 500) {
    const r = await supabase.from('notebook_notes').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }).order('id').range(offset, offset + 499)
    if (r.error) throw r.error
    notes.push(...r.data)
    if (r.data.length < 500) break
  }
  return notes
}
export type NoteDraft = Pick<NotebookNote, 'id' | 'title' | 'body' | 'style' | 'color' | 'pinned' | 'tags'>
export async function saveNote(note: NoteDraft, isNew: boolean): Promise<NotebookNote> {
  const { id, title, body, style, color, pinned, tags } = note
  const r = isNew
    ? await supabase.from('notebook_notes').insert({ id, title, body, style, color, pinned, tags }).select().single()
    : await supabase.from('notebook_notes').update({ title, body, style, color, pinned, tags }).eq('id', id).select().single()
  if (r.error) throw r.error
  return r.data
}
export async function removeNote(id: string) {
  const r = await supabase.from('notebook_notes').delete().eq('id', id)
  if (r.error) throw r.error
}

export async function loadExpenses(tripId: string): Promise<TripExpense[]> {
  const user = await requireUser()
  const r = await supabase.from('trip_expenses').select('*').eq('user_id', user.id).eq('trip_id', tripId).order('spent_on', { ascending: true, nullsFirst: false }).order('created_at').limit(1000)
  if (r.error) throw r.error
  return r.data.map(e => ({ ...e, amount: Number(e.amount) }))
}
export type ExpenseDraft = Pick<TripExpense, 'id' | 'trip_id' | 'label' | 'category' | 'amount' | 'spent_on' | 'note'>
export async function saveExpense(expense: ExpenseDraft, isNew: boolean): Promise<TripExpense> {
  const { id, trip_id, label, category, amount, spent_on, note } = expense
  const r = isNew
    ? await supabase.from('trip_expenses').insert({ id, trip_id, label, category, amount, spent_on, note }).select().single()
    : await supabase.from('trip_expenses').update({ label, category, amount, spent_on, note }).eq('id', id).select().single()
  if (r.error) throw r.error
  return { ...r.data, amount: Number(r.data.amount) }
}
export async function removeExpense(id: string) {
  const r = await supabase.from('trip_expenses').delete().eq('id', id)
  if (r.error) throw r.error
}

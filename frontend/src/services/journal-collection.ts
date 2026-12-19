import { supabase } from '@/lib/supabase'
import type { Database, Json } from '@/types/database.types'
import { builtinArtwork, builtinCatalog } from './sticker-catalog'
import { isJournalId } from './journal-routes'
import { journalRpc, type JournalRole } from './shared-journals'
import { requestError } from './request-errors'

type Row = Database['public']['Tables']['journal_entries']['Row']
type IndexRow = Pick<Row, 'id' | 'title' | 'content' | 'entry_date' | 'updated_at' | 'location_name' | 'tags' |
  'mood_name' | 'mood_enum' | 'mood_emoji' | 'status' | 'visibility' | 'scrapbook_layout'>

const catalog = new Map(builtinCatalog.map(item => [item.id, item]))
function isObject(value: Json): value is { [key: string]: Json | undefined } {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Only bundled illustrations belong in the index. Never turn a stored path or
// private asset ID into an image URL, or request a signed URL for every entry.
function preview(layout: Json | null) {
  let sticker: typeof builtinCatalog[number] | undefined
  let photos = 0, stickers = 0
  if (isObject(layout) && Array.isArray(layout.pages)) {
    for (const page of layout.pages) {
      if (!isObject(page) || !Array.isArray(page.elements)) continue
      for (const item of page.elements) {
        if (!isObject(item) || typeof item.assetId !== 'string') continue
        if (item.type === 'photo') photos++
        if (item.type !== 'sticker') continue
        stickers++
        const variant = typeof item.variant === 'string' ? item.variant : undefined
        sticker ??= catalog.get(builtinArtwork({ assetId: item.assetId, variant }))
      }
    }
  }
  return { sticker, photos, stickers }
}

export function normalizeQuery(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

export function indexEntry(row: IndexRow) {
  const mood = row.mood_name?.trim() || row.mood_enum || ''
  // Older entries can contain replacement characters in the emoji column.
  const emoji = row.mood_emoji && /\p{Extended_Pictographic}/u.test(row.mood_emoji) ? row.mood_emoji : ''
  const tags = Array.isArray(row.tags) ? row.tags : []
  const label = mood ? mood.charAt(0).toUpperCase() + mood.slice(1) : emoji
  return {
    id: row.id, title: row.title, excerpt: row.content.replace(/\s+/g, ' ').trim().slice(0, 240),
    date: row.entry_date, month: row.entry_date.slice(0, 7), updated: row.updated_at,
    place: row.location_name, tags, emoji, mood: label, moodKey: normalizeQuery(label),
    draft: row.status === 'draft', shared: row.visibility === 'friends',
    text: normalizeQuery([row.title, row.content, row.location_name, mood, emoji, ...tags].join(' ')),
    ...preview(row.scrapbook_layout),
  }
}

export type JournalSummary = ReturnType<typeof indexEntry>
export type EntrySort = 'newest' | 'oldest' | 'updated' | 'title'

export function filterCollection(entries: JournalSummary[], query: string, mood: string, month: string, sort: EntrySort) {
  const search = normalizeQuery(query)
  const tag = search.startsWith('#') ? search.slice(1).trim() : ''
  const words = search.split(/\s+/)
  const matches = entries.filter(entry =>
    (!mood || entry.moodKey === mood) &&
    (!month || entry.month === month) &&
    (tag ? entry.tags.some(t => normalizeQuery(t) === tag) : words.every(word => entry.text.includes(word)))
  )
  return matches.sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title, 'en', { sensitivity: 'base', numeric: true })
    if (sort === 'updated') return Date.parse(b.updated) - Date.parse(a.updated)
    const dateOrder = b.date.localeCompare(a.date)
    return (sort === 'oldest' ? -dateOrder : dateOrder) || Date.parse(b.updated) - Date.parse(a.updated)
  })
}

// Scope every batch to the chosen journal, including the default owner view.
// The general list API hydrates all media, which is expensive for full-text search.
export async function fetchJournalIndex(journalId: string, archived: boolean, signal: AbortSignal) {
  const role = isJournalId(journalId) && await journalRpc<JournalRole | null>('journal_role', { target_journal: journalId })
  if (!role || (archived && role !== 'owner')) throw requestError('This journal is unavailable or access has ended.', 403)
  const entries = new Map<string, JournalSummary>()
  const batch = 100
  for (let from = 0; !signal.aborted; from += batch) {
    const result = await supabase.from('journal_entries')
      .select('id,title,content,entry_date,updated_at,location_name,tags,mood_name,mood_enum,mood_emoji,status,visibility,scrapbook_layout')
      .eq('journal_id', journalId).eq('is_archived', archived).is('deleted_at', null)
      .order('entry_date', { ascending: false }).order('id')
      .range(from, from + batch - 1).abortSignal(signal)
    if (result.error) throw requestError('We couldn’t load your entries. Please try again.', result.status)
    const previous = entries.size
    for (const row of result.data) entries.set(row.id, indexEntry(row))
    if (result.data.length < batch || previous === entries.size) break
  }
  return Array.from(entries.values())
}

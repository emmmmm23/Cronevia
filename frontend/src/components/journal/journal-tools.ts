import { orderedActivities } from '@/composables/tripPlanner'
import { builtinCatalog, builtinPlacement } from '@/services/sticker-catalog'
import { constrainElement, type PaperStyle, type ScrapbookElement } from '@/types/scrapbook'
import type { ItineraryItem, TripDay } from '@/types'

export interface Starter {
  name: string
  art: string
  accent: string
  paper: PaperStyle
  text: string
}

export const starters: Starter[] = [
  {
    name: 'A day away', art: 'mayon-01', accent: 'ticket-01',
    paper: { pattern: 'dots', tint: 'sky', ink: 'ocean', font: 'serif' },
    text: 'Where the day took me\n\nA detail I almost missed\n\nWhat I’d come back for',
  },
  {
    name: 'Today’s focus', art: 'coffee-01', accent: 'pencil-01',
    paper: { pattern: 'grid', tint: 'cream', ink: 'sepia', font: 'sans' },
    text: 'One thing that matters today\n\n☐ Choose a priority\n☐ Block out quiet time\n☐ Take a screen break\n\nTomorrow can wait for',
  },
  {
    name: 'Three good things', art: 'gumamela-01', accent: 'butterfly-01',
    paper: { pattern: 'ruled', tint: 'rose', ink: 'berry', font: 'script' },
    text: 'Someone who made me smile\n\nSomething I did for myself\n\nA moment I want to keep',
  },
  {
    name: 'Packing list', art: 'jeepney-01', accent: 'camera-01',
    paper: { pattern: 'plain', tint: 'sage', ink: 'pine', font: 'mono' },
    text: 'Before leaving\n☐ Check tickets and IDs\n☐ Save an offline map\n☐ Charge the power bank\n\nIn my bag\n☐ Water bottle\n☐ Change of clothes\n☐ Toiletries\n☐ Chargers',
  },
  {
    name: 'Weekly reset', art: 'calendar-01', accent: 'bookmark-01',
    paper: { pattern: 'grid', tint: 'lilac', ink: 'graphite', font: 'serif' },
    text: 'A small win this week\n\nWhat took more energy than expected?\n\nFor next week\n☐ Pick three priorities\n☐ Schedule time to rest',
  },
  {
    name: 'Food diary', art: 'halo-halo-01', accent: 'mango-01',
    paper: { pattern: 'dots', tint: 'cream', ink: 'berry', font: 'script' },
    text: 'Where we ate\n\nThe first bite tasted like\n\nWhat I’d order next time',
  },
]

export function starterArt(starter: Starter): ScrapbookElement[] {
  function piece(key: string, x: number, y: number, width: number, rotation: number, zIndex: number) {
    const art = builtinCatalog.find(s => s.path === key + '.svg')!
    return constrainElement({ id: crypto.randomUUID(), type: 'sticker', ...builtinPlacement(art.id),
      aspectRatio: 100 / art.height, x, y, width, rotation, zIndex, frame: 'plain' })
  }
  return [
    piece(starter.art, .47, .48, .5, -7, 0),
    piece(starter.accent, .72, .70, .28, 12, 1),
    piece(starter.paper.tint === 'rose' ? 'tape-03' : 'tape-04', .72, .1, .31, 9, 2),
  ]
}

export function appendBlock(text: string, block: string) {
  if (!text) return block
  return text + (text.endsWith('\n\n') ? '' : text.endsWith('\n') ? '\n' : '\n\n') + block
}

// Checklists stay plain text in the story. Shared journals and older clients
// can read the same entry without an extra table or a second source of truth.
export function tasksIn(text: string) {
  return text.split('\n').flatMap((line, index) => {
    const match = /^(\s*)(☐|☑|(?:-\s+)?\[[xX ]\])\s+(.+)$/.exec(line)
    return match ? [{ index, label: match[3], done: /☑|x/i.test(match[2]), indent: match[1] }] : []
  })
}

export function editTask(text: string, index: number, change: 'toggle' | 'remove' | { label: string }) {
  const task = tasksIn(text).find(item => item.index === index)
  if (!task) return text
  const lines = text.split('\n')
  if (change === 'remove') lines.splice(index, 1)
  else {
    const label = typeof change === 'object' ? change.label.trim() : task.label
    if (!label) return text
    const done = change === 'toggle' ? !task.done : task.done
    lines[index] = task.indent + (done ? '☑ ' : '☐ ') + label
  }
  return lines.join('\n')
}

export function journalStops(day: TripDay, items: ItineraryItem[], activity?: string) {
  return orderedActivities(items).filter(item => item.trip_day_id === day.id && (!activity || item.id === activity))
    .map(item => ({
      id: item.id, title: item.title.replace(/[\r\n]+/g, ' '),
      time: item.scheduled_time?.slice(0, 5) || '', done: item.status === 'visited',
      include: !['skipped', 'cancelled'].includes(item.status),
    }))
}

export function itineraryBlock(stops: ReturnType<typeof journalStops>) {
  return stops.filter(stop => stop.include).map(stop =>
    (stop.done ? '☑ ' : '☐ ') + (stop.time ? stop.time + ' · ' : '') + stop.title
  ).join('\n')
}

import type { StickerCategory } from '@/types/sticker.types'

type Group = 'Doodles' | 'Nature' | 'Tape' | 'Travel' | 'Food' | 'Planning'

function sticker(key: string, category: StickerCategory, group: Group, name: string, keywords: string, fallback?: string, height = 100) {
  const path = key + '.svg'
  return { id: 'builtin-' + path, path, category, group, name, keywords, height,
    fallback: fallback ? 'builtin-' + fallback + '.svg' : undefined }
}

// The original twelve asset IDs are also the built-ins recognized by older clients.
// SVG view boxes are 100 units wide. Keep heights here in sync for precise handles.
export const builtinCatalog = [
  sticker('heart-01', 'hearts', 'Doodles', 'Berry heart', 'red love romance'),
  sticker('heart-02', 'hearts', 'Doodles', 'Pink heart', 'blush love romance'),
  sticker('star-01', 'stars', 'Doodles', 'Berry star', 'red night sparkle'),
  sticker('star-02', 'stars', 'Doodles', 'Pink star', 'blush night sparkle'),
  sticker('flower-01', 'flowers', 'Nature', 'Pink flower', 'blossom daisy spring'),
  sticker('flower-02', 'flowers', 'Nature', 'Lilac flower', 'purple blossom daisy spring'),
  sticker('tape-01', 'tape', 'Tape', 'Cream washi tape', 'beige stationery strip'),
  sticker('tape-02', 'tape', 'Tape', 'Rose washi tape', 'pink stationery strip'),
  sticker('leaf-01', 'leaves', 'Nature', 'Mint leaf', 'green botanical plant'),
  sticker('stamp-travel-01', 'travel', 'Travel', 'Travel stamp', 'passport postmark trip'),
  sticker('doodle-abstract-01', 'doodles', 'Doodles', 'Confetti trail', 'party dots squiggle'),
  sticker('doodle-abstract-02', 'doodles', 'Doodles', 'Peach ribbon', 'banner flag label'),

  sticker('jeepney-01', 'travel', 'Travel', 'Manila jeepney', 'philippines commute bus jeep ride', 'stamp-travel-01', 73),
  sticker('mayon-01', 'travel', 'Travel', 'Mount Mayon', 'philippines albay bicol volcano mountain sunset', 'stamp-travel-01'),
  sticker('banca-01', 'travel', 'Travel', 'Island banca', 'philippines bangka boat outrigger beach sea ocean', 'stamp-travel-01', 85),
  sticker('camera-01', 'travel', 'Travel', 'Film camera', 'photo snapshot photography vintage', 'stamp-travel-01', 80),
  sticker('ticket-01', 'travel', 'Travel', 'Boarding pass', 'flight airport airplane ticket plane journey', 'stamp-travel-01', 52),
  sticker('postcard-01', 'travel', 'Travel', 'Island postcard', 'mail letter souvenir seaside tropical stamp', 'stamp-travel-01', 75),
  sticker('coffee-01', 'other', 'Food', 'Barako coffee', 'kape batangas cafe mug drink breakfast', 'heart-01', 93),
  sticker('halo-halo-01', 'other', 'Food', 'Halo-halo', 'philippines dessert ube ice cream merienda halohalo', 'heart-02', 125),
  sticker('mango-01', 'other', 'Food', 'Golden mango', 'mangga fruit tropical guimaras yellow', 'leaf-01'),
  sticker('pandesal-01', 'other', 'Food', 'Warm pandesal', 'bread breakfast roll bakery merienda', 'doodle-abstract-02', 77),
  sticker('gumamela-01', 'flowers', 'Nature', 'Gumamela', 'flower hibiscus red tropical botanical', 'flower-01'),
  sticker('sampaguita-01', 'flowers', 'Nature', 'Sampaguita', 'philippines white flower jasmine botanical', 'flower-02'),
  sticker('monstera-01', 'leaves', 'Nature', 'Monstera', 'leaf green plant tropical botanical', 'leaf-01'),
  sticker('butterfly-01', 'other', 'Nature', 'Monarch butterfly', 'orange wings insect garden', 'flower-01', 87),
  sticker('shell-01', 'other', 'Nature', 'Scallop shell', 'seashell beach ocean summer pink sand', 'flower-02', 87),
  sticker('checklist-01', 'other', 'Planning', 'Daily checklist', 'tasks to do todo done list goals notes', 'doodle-abstract-02', 116),
  sticker('calendar-01', 'other', 'Planning', 'Marked date', 'calendar event schedule day appointment', 'heart-01', 96),
  sticker('pencil-01', 'other', 'Planning', 'Yellow pencil', 'write study school stationery draw', 'doodle-abstract-01'),
  sticker('clock-01', 'other', 'Planning', 'Alarm clock', 'morning time timer reminder deadline', 'star-01'),
  sticker('bookmark-01', 'other', 'Planning', 'Ribbon bookmark', 'flag reminder reading book star', 'star-01', 129),
  sticker('tape-03', 'tape', 'Tape', 'Gingham washi tape', 'pink checkered plaid stationery', 'tape-01', 31),
  sticker('tape-04', 'tape', 'Tape', 'Fern washi tape', 'green leaves gold botanical stationery', 'tape-01', 31),
]

const byId = new Map(builtinCatalog.map(item => [item.id, item]))

interface Placement { assetId: string; variant?: string }

/** Store a compatible built-in along with its optional artwork choice in layout JSON. */
export function builtinPlacement(id: string): Placement {
  const fallback = byId.get(id)?.fallback
  return fallback ? { assetId: fallback, variant: id } : { assetId: id }
}

/** Resolve to a catalog key, never to a URL or to a different private asset. */
export function builtinArtwork({ assetId, variant }: Placement): string {
  const art = variant && byId.get(variant)
  return art && art.fallback === assetId ? art.id : assetId
}

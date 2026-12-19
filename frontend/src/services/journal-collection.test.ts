import { describe, expect, it } from 'vitest'
import { filterCollection, indexEntry } from './journal-collection'

const row = {
  id: 'a', title: 'Page 10', content: 'A sunny day\nin the park.', tags: ['Morning walk'],
  entry_date: '2026-12-19', updated_at: '2026-12-19T11:00:00Z', location_name: 'Las Piñas',
  mood_emoji: '??', mood_name: null, mood_enum: 'happy', status: 'published',
  visibility: 'private', scrapbook_layout: null,
} as const
const first = indexEntry({ ...row, tags: [...row.tags] })
const second = indexEntry({ ...row, tags: ['morning'], id: 'b', title: 'Page 2', entry_date: '2026-10-18',
  mood_name: 'Star-struck', mood_emoji:'🤩', updated_at:'2026-12-20T11:00:00Z' })

describe('journal collection', () => {
  it('uses specific mood labels ahead of legacy categories and suppresses corrupted emoji', () => {
    expect(first).toMatchObject({ moodKey:'happy', mood:'Happy', emoji:'' })
    expect(second).toMatchObject({ moodKey:'star-struck', emoji:'🤩' })
    expect(filterCollection([first, second], '', 'star-struck', '2026-10', 'newest')).toEqual([second])
  })
  it('finds words across fields, supports exact tags and leaves the index order intact', () => {
    const rows = [first, second]
    expect(filterCollection(rows, '  pinas   sunny  ', '', '', 'oldest')).toEqual([second, first])
    expect(filterCollection(rows, '#Morning', '', '', 'title')).toEqual([second])
    expect(filterCollection(rows, '#morning WALK', '', '', 'newest')).toEqual([first])
    expect(filterCollection(rows, '', '', '', 'title')).toEqual([second, first])
    expect(filterCollection(rows, '', '', '', 'updated')).toEqual([second, first])
    expect(rows).toEqual([first, second])
  })
  it('never exposes uploaded asset IDs or user-supplied URLs on the shelf', () => {
    const summary = indexEntry({ ...row, tags:[], scrapbook_layout:{ pages:[null, {elements:[
      {type:'photo',assetId:'private-media-id'},
      {type:'sticker',assetId:'https://example.com/private' },
      {type:'sticker',assetId:'builtin-heart-01.svg',variant:'../../../private'},
    ]}] } })
    expect(summary).toMatchObject({photos:1, stickers:2, sticker:{path:'heart-01.svg'}})
    expect(JSON.stringify(summary)).not.toContain('private')
  })
})

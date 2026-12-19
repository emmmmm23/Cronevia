import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { builtinArtwork, builtinCatalog, builtinPlacement } from './sticker-catalog'
import { fetchBuiltinAssets } from './sticker.service'

describe('Built-in sticker catalog', () => {
  it('keeps the original placement IDs and maps notebook art to those IDs', async () => {
    const legacy = (await fetchBuiltinAssets()).map(s => s.id)
    expect(legacy).toEqual([
      'builtin-heart-01.svg', 'builtin-heart-02.svg', 'builtin-star-01.svg', 'builtin-star-02.svg',
      'builtin-flower-01.svg', 'builtin-flower-02.svg', 'builtin-tape-01.svg', 'builtin-tape-02.svg',
      'builtin-leaf-01.svg', 'builtin-stamp-travel-01.svg', 'builtin-doodle-abstract-01.svg', 'builtin-doodle-abstract-02.svg',
    ])
    const all = await fetchBuiltinAssets(true)
    expect(all).toHaveLength(builtinCatalog.length)
    expect(new Set(all.map(s => s.id)).size).toBeGreaterThan(30)
    for (const item of all) {
      const saved = builtinPlacement(item.id)
      expect(legacy).toContain(saved.assetId)
      expect(builtinArtwork(JSON.parse(JSON.stringify(saved)))).toBe(item.id)
      expect(builtinArtwork({assetId: saved.assetId})).toBe(saved.assetId)
    }
  })

  it('resolves only matching catalog pairs, leaving uploads and older layouts alone', () => {
    const raw = '33333333-3333-4333-8333-333333333333'
    const variant = 'builtin-jeepney-01.svg'
    expect(builtinPlacement(raw)).toEqual({ assetId: raw })
    expect(builtinArtwork({ assetId: raw, variant })).toBe(raw)
    expect(builtinArtwork({ assetId: 'builtin-leaf-01.svg', variant })).toBe('builtin-leaf-01.svg')
    const saved = builtinPlacement(variant)
    for (const key of ['../other.svg', 'https://example.test/other.svg', raw, '__proto__']) {
      expect(builtinArtwork({ ...saved, variant: key })).toBe(saved.assetId)
    }
  })

  it('has a local SVG with the declared aspect ratio for every unique artwork', () => {
    expect(new Set(builtinCatalog.map(s => s.id)).size).toBe(builtinCatalog.length)
    for (const item of builtinCatalog) {
      const source = readFileSync('public/stickers-builtin/' + item.path, 'utf8')
      const svg = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
      expect(svg.localName, item.path).toBe('svg')
      expect(svg.getAttribute('viewBox'), item.path).toBe('0 0 100 ' + item.height)
      expect(svg.querySelector('script,image,foreignObject,[href]:not([href^="#"])')).toBeNull()
    }
  })
})

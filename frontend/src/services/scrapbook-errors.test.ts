import { describe, expect, it, vi } from 'vitest'
import { scrapbookError } from './scrapbook-errors'

describe('scrapbook diagnostics', () => {
  it('keeps private upload details out of warnings and user messages', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const error = new Error('Could not decode https://example.test/private?token=fixture')
      for (const action of ['load', 'save', 'stickers', 'upload'] as const) {
        expect(scrapbookError(error, action)).not.toContain('fixture')
      }
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })

  it('preserves actionable guidance without echoing raw messages', () => {
    expect(scrapbookError(new Error('File size exceeded for private.png'), 'upload'))
      .toBe('File size must be under 5 MB.')
  })
})

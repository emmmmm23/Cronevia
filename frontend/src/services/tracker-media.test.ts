import { expect, it, vi } from 'vitest'
import { trackerAssetUrl, uploadTrackerImage } from './trackers.service'

const storage = vi.hoisted(() => ({ createSignedUrl: vi.fn(), upload: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ supabase: { storage: { from: () => storage } } }))
vi.mock('@/services/supabase-api', () => ({ requireUser: async () => ({ id: 'owner' }) }))

it('requires fresh storage permission before returning a previously viewed tracker photo', async () => {
  const path = 'owner/trackers/photo.png'
  storage.createSignedUrl
    .mockResolvedValueOnce({ data: { signedUrl: 'private-photo' } })
    .mockResolvedValueOnce({ error: new Error('Access denied') })
  await expect(trackerAssetUrl(path)).resolves.toBe('private-photo')
  expect(storage.createSignedUrl).toHaveBeenCalledWith(path, 60)
  await expect(trackerAssetUrl(path)).rejects.toThrow('Access denied')
})

it('requires revalidation for new tracker uploads', async () => {
  const photo = new File(['photo'], 'photo.png', { type: 'image/png' })
  storage.upload.mockResolvedValueOnce({ error: null })
  const path = await uploadTrackerImage(photo)
  expect(storage.upload).toHaveBeenCalledWith(path, photo, expect.objectContaining({ cacheControl: '0' }))
})

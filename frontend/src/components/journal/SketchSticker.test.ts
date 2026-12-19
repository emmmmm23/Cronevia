import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import SketchSticker from './SketchSticker.vue'

enableAutoUnmount(afterEach)
afterEach(() => vi.restoreAllMocks())

function mountMaker() {
  const pixels = new Uint8ClampedArray(1024 * 640 * 4)
  const context = {
    clearRect() { pixels.fill(0) },
    measureText: () => ({ width: 300, actualBoundingBoxLeft: 150, actualBoundingBoxRight: 150,
      actualBoundingBoxAscent: 30, actualBoundingBoxDescent: 30 }),
    fillText: vi.fn(() => {
      // Edge-to-edge lettering forces the crop to preserve a 10:1 maximum ratio.
      pixels[3] = pixels[1023 * 4 + 3] = 255
    }),
    getImageData: () => ({ data: pixels }),
    drawImage: vi.fn(),
    beginPath: vi.fn(), arc: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(),
    fill: vi.fn(() => { pixels[3] = 255 })
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
  const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementation(cb => cb(new Blob(['test'], { type: 'image/png' })))
  const maker = mount(SketchSticker, { global: { stubs: {
    AppSheet: { template: '<section><slot /><slot name="footer" /></section>' }
  } } })
  return { maker, context, toBlob }
}

describe('SketchSticker', () => {
  it('exports the live label with padding and a safe sticker ratio', async () => {
    const { maker, context, toBlob } = mountMaker()
    const add = maker.get('button.submit')
    expect(add.attributes('disabled')).toBeDefined()
    await maker.get('.modes button:last-child').trigger('click')
    await maker.get('[aria-label="Sticker text"]').setValue(' Manila ')
    await maker.get('[aria-label="Label font"]').setValue('Typewriter')
    await maker.get('[aria-label="Ocean"]').trigger('click')
    await add.trigger('click')
    await flushPromises()
    expect(context.fillText).toHaveBeenCalledWith('Manila', 512, 320)
    expect(context).toMatchObject({ fillStyle: '#32688a', font: expect.stringContaining('Courier') })
    expect(context.drawImage).toHaveBeenCalledWith(maker.get('canvas').element, 0, 0, 1024, 1, 12, 52, 1024, 1)
    const output = toBlob.mock.contexts[0] as HTMLCanvasElement
    expect(output.width / output.height).toBeLessThanOrEqual(10)
    expect(maker.emitted('create')?.[0][0]).toMatchObject({ name: 'handmade.png', type: 'image/png' })
  })

  it('allows clear and undo, retries failed PNG encoding, and respects read-only state', async () => {
    const { maker, toBlob } = mountMaker()
    const surface = maker.get('canvas')
    surface.element.setPointerCapture = vi.fn()
    vi.spyOn(surface.element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 512, 320))
    const event = { pointerId: 1, button: 0, clientX: 120, clientY: 80 }
    surface.element.dispatchEvent(new PointerEvent('pointerdown', event))
    surface.element.dispatchEvent(new PointerEvent('pointerup', event))
    await flushPromises()
    const add = maker.get('button.submit')
    expect(add.attributes('disabled')).toBeUndefined()
    await maker.get('.history button:last-child').trigger('click')
    expect(add.attributes('disabled')).toBeDefined()
    await maker.get('[aria-label="Undo stroke"]').trigger('click')
    toBlob.mockImplementationOnce(cb => cb(null))
    await add.trigger('click')
    await flushPromises()
    expect(maker.get('[role="alert"]').text()).toContain('try again')
    expect(maker.emitted('create')).toBeUndefined()
    await add.trigger('click')
    await flushPromises()
    expect(maker.emitted('create')).toHaveLength(1)
    await maker.setProps({ disabled: true })
    expect(add.attributes('disabled')).toBeDefined()
  })
})

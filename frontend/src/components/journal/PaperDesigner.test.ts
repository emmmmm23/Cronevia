import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { emptyLayout, paperClasses, resolvePaper, validateScrapbook, type PaperStyle } from '@/types/scrapbook'
import PaperDesigner from './PaperDesigner.vue'

const paper: PaperStyle = { pattern: 'grid', ink: 'pine', tint: 'sage', font: 'mono' }

describe('Journal paper', () => {
  it('preserves old notebook rendering and round trips the new style with artwork', () => {
    const layout = emptyLayout()
    expect(paperClasses(layout.paper)).toEqual([])
    layout.paper = paper
    layout.pages[1].elements.push({
      id: 'keepsake', type: 'sticker', assetId: 'builtin-stamp-travel-01.svg', variant: 'builtin-mayon-01.svg',
      x: .25, y: .4, rotation: 2, aspectRatio: 1, width: .2, frame: 'plain', zIndex: 0,
    })
    expect(validateScrapbook(JSON.parse(JSON.stringify(layout)))).toEqual(layout)
  })

  it('accepts only known options from shared JSON and leaves valid choices intact', () => {
    const futureStyle = JSON.parse('{"pattern":"dots","ink":"hidden","tint":"rose","font":["sans"],"key":"x"}')
    expect(resolvePaper(futureStyle)).toEqual({ pattern: 'dots', tint: 'rose', ink: 'sepia', font: 'serif' })
    expect(paperClasses(futureStyle)).toEqual([
      'custom-paper', 'paper-pattern-dots', 'paper-tint-rose', 'paper-ink-sepia', 'paper-font-serif',
    ])
  })

  it('changes exactly one property, reflects it in the sample and restores the legacy layout', async () => {
    const wrapper = mount(PaperDesigner, { props: { modelValue: paper } })
    expect(wrapper.findAll('button[aria-pressed=true]')).toHaveLength(4)
    await wrapper.get('button.paper-ink-berry').trigger('click')
    const next = { ...paper, ink: 'berry' as const }
    expect(wrapper.emitted('update:modelValue')).toEqual([[next]])
    expect(paper.ink).toBe('pine')
    await wrapper.setProps({ modelValue: next })
    expect(wrapper.get('.paper-sample').classes()).toContain('paper-ink-berry')
    expect(wrapper.get('button.paper-ink-berry').attributes('aria-pressed')).toBe('true')
    await wrapper.get('.paper-summary button').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual([undefined])
    wrapper.unmount()
  })

  it('keeps controls read-only while saving', async () => {
    const wrapper = mount(PaperDesigner, { props: { modelValue: paper, disabled: true } })
    expect(wrapper.findAll('fieldset:disabled')).toHaveLength(4)
    await wrapper.get('button.paper-pattern-dots').trigger('click')
    await wrapper.get('.paper-summary button').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    wrapper.unmount()
  })
})

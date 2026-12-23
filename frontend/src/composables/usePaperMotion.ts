import { nextTick, onBeforeUnmount } from 'vue'
import { animate, utils, type AnimationParams, type TargetsParam } from 'animejs'

/** Short anime.js moments that skip reduced motion, stop on unmount and leave no inline styles behind. */
export function usePaperMotion() {
  const running = new Set<ReturnType<typeof animate>>()
  let active = true
  async function play(targets: () => TargetsParam | null | undefined, params: AnimationParams) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    await nextTick()
    const found = active && targets()
    if (!found) return
    const animation = animate(found, {
      ease: 'outCubic', ...params,
      onComplete: () => { running.delete(animation); utils.cleanInlineStyles(animation) },
    })
    running.add(animation)
  }
  onBeforeUnmount(() => { active = false; running.forEach(a => a.revert()); running.clear() })
  return play
}

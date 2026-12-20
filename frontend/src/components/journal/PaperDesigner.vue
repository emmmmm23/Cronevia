<script setup lang="ts">
import { computed } from 'vue'
import { paperClasses, paperOptions, resolvePaper, type PaperStyle } from '@/types/scrapbook'
import './journal-paper.css'

const props = defineProps<{ modelValue?: PaperStyle; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [style?: PaperStyle] }>()
const current = computed(() => resolvePaper(props.modelValue))
const groups = { pattern: 'Pattern', tint: 'Paper color', ink: 'Ink', font: 'Lettering' }
const names: Record<PaperStyle[keyof PaperStyle], string> = {
  ruled: 'Ruled', plain: 'Plain', dots: 'Dots', grid: 'Grid',
  cream: 'Cream', rose: 'Rose', sage: 'Sage', sky: 'Sky', lilac: 'Lilac',
  sepia: 'Sepia', berry: 'Berry', pine: 'Pine', ocean: 'Ocean', graphite: 'Graphite',
  serif: 'Serif', script: 'Script', mono: 'Mono', sans: 'Sans',
}
function choose(key: keyof PaperStyle, value: PaperStyle[keyof PaperStyle]) {
  if (!props.disabled && value !== current.value[key]) {
    emit('update:modelValue', { ...current.value, [key]: value })
  }
}
</script>

<template>
  <div class="paper-designer" @keydown.stop>
    <div class="paper-sample" :class="paperClasses(current)" role="img"
         :aria-label="`Preview of ${current.pattern} paper in ${current.tint} with ${current.ink} ink and ${current.font} lettering`">
      <span>A quiet morning</span>
      <p>Sunlight on the kitchen table.</p>
      <svg class="sunrise" aria-hidden="true" viewBox="0 0 84 68" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
        <path d="M10 45q18-2 32 0t32-1M23 43a19 19 0 0 1 38 0M19 53q11-2 21 0t23-1M32 60l17 1"/>
        <path d="m11 34 5 2m0-16 6 5m5-14 3 7m12-13-1 10m15-6-3 9m14-2-6 8m14 5-7 3"/>
      </svg>
    </div>
    <fieldset v-for="(heading, key) in groups" :key="key" :disabled="disabled">
      <legend>{{ heading }}</legend>
      <div class="choices">
        <button v-for="option in paperOptions[key]" :key="option" type="button"
                :class="'paper-' + key + '-' + option"
                :aria-pressed="current[key] === option" @click="choose(key, option)">
          <span v-if="key === 'font'" aria-hidden="true" class="font-sample">Aa</span>
          <span v-else :class="key + '-sample'" aria-hidden="true" />
          {{ names[option] }}
          <svg v-if="current[key] === option" class="check" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="8" fill="currentColor"/>
            <path d="m4 8 2.7 2.7 5-5.5" stroke="white" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    </fieldset>
    <div class="paper-summary">
      <span>Applies to both pages.</span>
      <button type="button" :disabled="disabled || !modelValue" @click="emit('update:modelValue', undefined)">Reset paper</button>
    </div>
  </div>
</template>

<style scoped>
.paper-designer {
  display: grid;
  gap: 14px;
  color: #514535;
  font: 13px/1.4 Inter, system-ui, sans-serif;
  --teal: light-dark(#225c54, #9dd6c7);
  --berry: light-dark(#862f4f, #f2abc0);
  container-type: inline-size;
}
.paper-sample, .pattern-sample, .tint-sample, .ink-sample {
  color-scheme: light;
  --theme-light-surface: initial;
}
.paper-sample {
  position: relative;
  margin: 4px 2px 6px;
  padding: 15px 22% 15px 28px;
  border-radius: 2px 9px 9px 2px;
  border-left: 5px solid var(--paper-ink);
  box-shadow: 0 1px 3px #62452430, 0 3px 0 #fffaf2, 0 4px 0 #d5c8b8, 0 7px 10px #48261318;
  font: clamp(16px, 4cqi, 18px)/1.45 var(--paper-face);
  color: var(--paper-ink);
  --paper-line: #66534136;
  --paper-dot: #6653416b;
}
.sunrise { position: absolute; width: 16%; right: 4%; top: 50%; transform: translateY(-48%) rotate(-5deg) }
.paper-sample::before {
  content: '';
  position: absolute;
  right: 15%;
  top: -7px;
  width: 70px;
  height: 14px;
  background: repeating-linear-gradient(55deg, #b85a6a99 0 5px, #efb2aabf 5px 10px);
  transform: rotate(4deg);
}
.paper-sample::after {
  content: '';
  position: absolute;
  inset: 8px auto 8px 7px;
  width: 9px;
  background: radial-gradient(circle, #49362288 2px, #fffcf7cc 2.5px, transparent 3.5px) center / 100% 16px repeat-y;
}
.paper-sample span { font-size: 1.25em }
.paper-sample p { margin: 0 }
fieldset { min-width: 0; border: 0; margin: 0; padding: 0 }
legend { font: 600 18px/1.2 'Crimson Text', Georgia, serif; margin-bottom: 5px; padding: 0 }
.choices {
  --paper-line: #6e543746;
  --paper-dot: #6e54378c;
  display: flex;
  gap: clamp(4px, 1.5vw, 8px);
  flex-wrap: wrap;
}
.choices button {
  position: relative;
  display: flex;
  flex: 1 1 44px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 52px;
  min-width: 44px;
  padding: 6px 0;
  font-size: 12px;
  color: inherit;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 8px;
}
.choices button:hover:enabled { border-color: var(--teal) }
.choices button[aria-pressed="true"] {
  color: var(--teal);
  background: color-mix(in srgb, var(--teal) 8%, transparent);
  border-color: var(--teal);
  font-weight: 600;
}
.check { position: absolute; right: -3px; top: -4px; width: 15px; height: 15px; color: var(--teal) }
.ink-sample, .tint-sample, .pattern-sample {
  display: block;
  height: 24px;
  box-shadow: inset 0 0 0 1px #59462a42, 0 2px 2px #51382b1c;
}
.ink-sample {
  width: 24px;
  border-radius: 50% 44% 51% 46%;
  background: radial-gradient(circle at 31% 26%, #fff8 1px, transparent 3px), var(--paper-ink);
}
.tint-sample, .pattern-sample { width: min(72%, 48px); border-radius: 2px 5px 2px 2px }
.tint-sample { background-color: var(--paper-tint); transform: rotate(-4deg) }
.pattern-sample { --paper-spacing: 6px; background-color: #fffdf6 }
.font-sample { font: 22px/24px var(--paper-face) }
.paper-summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; color: #695b4d }
.paper-summary button { min-height: 44px; text-decoration: underline; text-underline-offset: 3px; color: var(--berry); background: none; border: 0 }
button { cursor: pointer }
button:disabled { opacity: .55; cursor: default }
button:focus-visible { outline: 2px solid var(--berry); outline-offset: 2px }
@container (max-width: 345px) {
  .choices { gap: 4px }
  .choices button { font-size: 11px }
  .paper-sample { padding: 12px 10px 12px 22px }
  .sunrise { display: none }
}
@media (prefers-reduced-motion: no-preference) {
  .choices button span { transition: transform .16s ease-out }
  .choices button:hover:enabled span { transform: translateY(-2px) rotate(-3deg) }
}
</style>

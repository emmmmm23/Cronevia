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
  color-scheme: light;
}
.paper-sample {
  position: relative;
  margin: 4px 1px 1px;
  padding: 16px 18px;
  border-radius: 2px 6px 6px 2px;
  border-left: 4px solid var(--paper-ink);
  box-shadow: 0 1px 3px #62452430, 0 3px 0 #fffaf2, 0 4px 0 #d5c8b8;
  font: 18px/1.5 var(--paper-face);
  color: var(--paper-ink);
}
.paper-sample::before {
  content: '';
  position: absolute;
  right: 10%;
  top: -6px;
  width: 56px;
  height: 14px;
  background: repeating-linear-gradient(55deg, #b2b599b8 0 5px, #d2d0b7bd 5px 10px);
  transform: rotate(6deg);
}
.paper-sample span { font-size: 1.25em }
.paper-sample p { margin: 0 }
fieldset { min-width: 0; border: 0; margin: 0; padding: 0 }
legend { font-weight: 600; margin-bottom: 6px; padding: 0 }
.choices {
  --paper-line: #6e543746;
  --paper-dot: #6e54378c;
  display: flex;
  gap: clamp(4px, 1.5vw, 8px);
  flex-wrap: wrap;
}
.choices button {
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
  color: #554638;
  background-color: #fffcf5;
  border: 1px solid #d9cdba;
  border-radius: 6px;
}
.choices button:hover:enabled { border-color: #966c4f }
.choices button[aria-pressed="true"] {
  color: #68233a;
  background-color: #fbefe6;
  border-color: #782d43;
  box-shadow: inset 0 0 0 1px #782d43;
  font-weight: 600;
}
.ink-sample, .tint-sample, .pattern-sample { display: block; height: 20px; box-shadow: inset 0 0 0 1px #59462a35 }
.ink-sample { width: 20px; border-radius: 50%; background-color: var(--paper-ink) }
.tint-sample { width: 64%; border-radius: 2px; background-color: var(--paper-tint) }
.pattern-sample { width: 32px; --paper-spacing: 6px }
.font-sample { font: 19px/20px var(--paper-face) }
.paper-summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; color: #695b4d }
.paper-summary button { min-height: 44px; text-decoration: underline; color: #762d42; background: none; border: 0 }
button { cursor: pointer }
button:disabled { opacity: .55; cursor: default }
button:focus-visible { outline: 2px solid #782d43; outline-offset: 2px }
@media (max-width: 359px) { .choices button { font-size: 11px } }
</style>

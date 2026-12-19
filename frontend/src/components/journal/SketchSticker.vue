<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppSheet from '@/components/shared/AppSheet.vue'

const props = defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ create: [file: File]; close: [] }>()

const width = 1024, height = 640
const palette = [
  ['Walnut', '#51382f'], ['Berry', '#902e49'], ['Terracotta', '#c06342'],
  ['Honey', '#d59631'], ['Fern', '#52724d'], ['Ocean', '#32688a']
]
const fonts = {
  Handwritten: '"Caveat", "Segoe Print", cursive',
  Book: 'Georgia, serif',
  Typewriter: '"Courier New", monospace',
  Bold: 'Arial, sans-serif'
}
type Point = { x: number; y: number }
type Stroke = { ink: string; size: number; points: Point[] }
const surface = ref<HTMLCanvasElement>()
const textInput = ref<HTMLInputElement>()
const mode = ref<'draw' | 'label'>('draw')
const ink = ref(palette[0][1]), labelInk = ref(palette[1][1])
const size = ref(15), font = ref<keyof typeof fonts>('Handwritten'), label = ref('')
const position = { x: width / 2, y: height / 2 }
const busy = ref(false), unavailable = ref(false), error = ref('')
const blocked = computed(() => props.disabled || busy.value || unavailable.value)
const strokes: (Stroke | 'clear')[] = []
const cursor = ref(0), count = ref(0), hasInk = ref(false)
const drawing = ref(false)
let gesture: { id: number; stroke?: Stroke } | null = null
let frame = 0, disposed = false

function paintStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const [start] = stroke.points
  ctx.fillStyle = ctx.strokeStyle = stroke.ink
  ctx.lineWidth = stroke.size
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.arc(start.x, start.y, stroke.size / 2, 0, Math.PI * 2)
  ctx.fill()
  if (stroke.points.length === 1) return
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  for (const point of stroke.points) ctx.lineTo(point.x, point.y)
  ctx.stroke()
}

function render() {
  const ctx = surface.value?.getContext('2d')
  if (!ctx) { unavailable.value = true; return }
  ctx.clearRect(0, 0, width, height)
  for (let i = 0; i < cursor.value; i++) {
    const stroke = strokes[i]
    if (stroke === 'clear') ctx.clearRect(0, 0, width, height)
    else paintStroke(ctx, stroke)
  }
  if (gesture?.stroke) paintStroke(ctx, gesture.stroke)
  const text = label.value.trim()
  if (!text) return
  const face = (px: number) => (font.value === 'Bold' ? 'bold ' : '') + px + 'px ' + fonts[font.value]
  ctx.font = face(148)
  const fontSize = Math.min(148, 148 * (width - 72) / Math.max(1, ctx.measureText(text).width))
  ctx.font = face(fontSize)
  ctx.fillStyle = labelInk.value
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const box = ctx.measureText(text)
  const x = Math.max(box.actualBoundingBoxLeft + 8, Math.min(width - box.actualBoundingBoxRight - 8, position.x))
  const y = Math.max(box.actualBoundingBoxAscent + 8, Math.min(height - box.actualBoundingBoxDescent - 8, position.y))
  ctx.fillText(text, x, y)
}
function queueRender() {
  if (!frame && !disposed) frame = requestAnimationFrame(() => { frame = 0; render() })
}
onMounted(() => {
  render()
  // Repaint if the handwriting font arrived after the dialog opened.
  void document.fonts?.ready.then(queueRender)
})
onBeforeUnmount(() => { disposed = true; cancelAnimationFrame(frame) })
watch([font, label, labelInk], queueRender)

function seek(index: number) {
  cursor.value = index
  hasInk.value = index > 0 && strokes[index - 1] !== 'clear'
  queueRender()
}
function commit(stroke: Stroke | 'clear') {
  strokes.splice(cursor.value)
  count.value = strokes.push(stroke)
  seek(count.value)
}
function point(event: PointerEvent) {
  const rect = surface.value!.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) * width / rect.width,
    y: (event.clientY - rect.top) * height / rect.height
  }
}
function begin(event: PointerEvent) {
  if (blocked.value || gesture || event.button !== 0) return
  const canvas = surface.value!
  canvas.setPointerCapture(event.pointerId)
  drawing.value = true
  gesture = { id: event.pointerId }
  if (mode.value === 'draw') gesture.stroke = { ink: ink.value, size: size.value, points: [] }
  move(event)
}
function move(event: PointerEvent) {
  if (gesture?.id !== event.pointerId) return
  if (gesture.stroke) gesture.stroke.points.push(point(event))
  else Object.assign(position, point(event))
  queueRender()
}
function end(event: PointerEvent) {
  if (gesture?.id !== event.pointerId) return
  if (event.type === 'pointerup') move(event)
  if (gesture.stroke) commit(gesture.stroke)
  gesture = null
  drawing.value = false
}
function nudge(event: KeyboardEvent) {
  if (blocked.value || mode.value !== 'label' || !event.key.startsWith('Arrow')) return
  event.preventDefault()
  const step = event.shiftKey ? 40 : 8
  if (event.key === 'ArrowLeft') position.x -= step
  if (event.key === 'ArrowRight') position.x += step
  if (event.key === 'ArrowUp') position.y -= step
  if (event.key === 'ArrowDown') position.y += step
  position.x = Math.min(width, Math.max(0, position.x))
  position.y = Math.min(height, Math.max(0, position.y))
  queueRender()
}
async function editLabel() {
  mode.value = 'label'
  await nextTick()
  textInput.value?.focus()
}

// The scrapbook stores ratios between 1:10 and 10:1. Keep narrow strokes
// proportional and leave transparent space even when ink reaches all edges.
function trim(canvas: HTMLCanvasElement) {
  const data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data
  let left = width, top = height, right = -1, bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue
      left = Math.min(left, x); right = Math.max(right, x)
      top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
  }
  if (right < 0) return
  const w = right - left + 1, h = bottom - top + 1
  const output = document.createElement('canvas')
  output.width = Math.max(w + 24, Math.ceil((h + 24) / 10))
  output.height = Math.max(h + 24, Math.ceil((w + 24) / 10))
  output.getContext('2d')!.drawImage(canvas, left, top, w, h,
    Math.floor((output.width - w) / 2), Math.floor((output.height - h) / 2), w, h)
  return output
}
async function create() {
  if (blocked.value || drawing.value) return
  error.value = ''
  busy.value = true
  try {
    render()
    const output = trim(surface.value!)
    if (!output) { error.value = 'Draw something or type a label first.'; return }
    const png = await new Promise<Blob | null>(resolve => output.toBlob(resolve, 'image/png'))
    if (!png || png.size > 5 * 1024 * 1024) throw new Error('Invalid PNG')
    if (!disposed && !props.disabled) emit('create', new File([png], 'handmade.png', { type: 'image/png' }))
  } catch {
    error.value = 'Couldn’t make the sticker. Your design is still here. Please try again.'
  } finally { busy.value = false }
}
</script>

<template>
  <AppSheet :model-value="true" title="Make a sticker" @update:model-value="emit('close')" @keydown.stop>
    <div class="maker">
      <div class="tools">
        <div role="group" aria-label="Sticker tool" class="modes">
          <button :aria-pressed="mode === 'draw'" :disabled="blocked || drawing" @click="mode='draw'">Draw</button>
          <button :aria-pressed="mode === 'label'" :disabled="blocked || drawing" @click="editLabel">Label</button>
        </div>
        <div v-if="mode === 'draw'" class="history">
          <button aria-label="Undo stroke" :disabled="blocked || drawing || !cursor" @click="seek(cursor-1)">↶</button>
          <button aria-label="Redo stroke" :disabled="blocked || drawing || cursor === count" @click="seek(cursor+1)">↷</button>
          <button :disabled="blocked || drawing || !hasInk" @click="commit('clear')">Clear ink</button>
        </div>
        <select v-else v-model="font" aria-label="Label font" :disabled="blocked">
          <option v-for="(_, name) in fonts" :key="name" :value="name">{{ name }}</option>
        </select>
      </div>
      <label v-if="mode === 'draw'" class="weight">
        Pen width
        <input v-model.number="size" type="range" min="4" max="52" :disabled="blocked" />
        <span aria-hidden="true" :style="{background:ink, width:size/2+'px'}"></span>
      </label>
      <input v-else ref="textInput" v-model="label" type="text" :disabled="blocked" maxlength="48"
        aria-label="Sticker text" placeholder="Type a label" />
      <div role="group" aria-label="Ink color" class="palette">
        <button v-for="[name, color] in palette" :key="name" :disabled="blocked" :aria-label="name"
          :title="name" :aria-pressed="(mode === 'draw' ? ink : labelInk) === color" :style="{color}"
          @click="mode === 'draw' ? ink=color : labelInk=color"></button>
      </div>
      <div class="paper">
        <canvas ref="surface" :width="width" :height="height" :tabindex="mode === 'label' ? 0 : -1"
          :style="{ cursor: mode === 'draw' ? 'crosshair' : 'move' }" aria-label="Sticker canvas"
          @pointerdown="begin" @pointermove="move" @pointerup="end" @pointercancel="end"
          @lostpointercapture="end" @keydown="nudge"></canvas>
      </div>
      <p v-if="unavailable" role="alert">Your browser can’t draw stickers. You can still upload a PNG.</p>
      <p v-else-if="error" role="alert">{{ error }}</p>
      <p v-else>{{ mode === 'draw' ? 'Draw with your finger, pen or mouse. The dotted paper stays here.' : 'Tap or drag to place your label. Use the arrow keys for small adjustments.' }}</p>
    </div>
    <template #footer>
      <button class="submit" :disabled="blocked || drawing || (!hasInk && !label.trim())" @click="create">
        {{ busy ? 'Making sticker…' : 'Add sticker' }}
      </button>
    </template>
  </AppSheet>
</template>

<style scoped>
.maker { display:grid; gap:10px; color:#553e30; font:14px/1.4 'Inter',sans-serif }
.tools,.modes,.history,.palette { display:flex; align-items:center }
.tools,.palette { justify-content:space-between; gap:6px; flex-wrap:wrap }
button,input,select { font:inherit; color:inherit; border:0; background:none; min-height:44px }
button { min-width:44px; padding:0 10px; border-radius:7px; cursor:pointer }
button:disabled { cursor:default; opacity:.45 }
button:focus-visible,input:focus-visible,select:focus-visible,canvas:focus-visible { outline:2px solid #803a49; outline-offset:2px }
.modes { border-radius:8px; background:#e9e1d2; padding:3px }
.modes button[aria-pressed=true] { background:#fffcf6; color:#74283c; box-shadow:0 1px 4px #70422220 }
.history button[aria-label] { font:24px Georgia,serif }
.history button:enabled:hover { background:#eee6d8 }
.palette { gap:0 }
.palette button { padding:0; display:grid; place-items:center }
.palette button::before { content:''; width:28px; aspect-ratio:1; border-radius:50%; background:currentColor }
.palette button[aria-pressed=true]::before { outline:2px solid #674634; outline-offset:3px }
.weight { display:grid; align-items:center; grid-template-columns:auto 1fr 26px; gap:12px }
.weight span { border-radius:50%; aspect-ratio:1; justify-self:center }
input[type=range] { width:100%; min-width:0; accent-color:#74283c; cursor:pointer }
select,input[type=text] { border:1px solid #d4c3ac; border-radius:7px; background:#fffbf3; padding:8px; font-size:16px }
input[type=text] { min-width:0; width:100% }
.paper { border:1px solid #d8c8ad; border-radius:10px; background:radial-gradient(#dacdb8 1px,transparent 1px) center / 16px 16px #fffdf7 }
canvas { display:block; width:100%; height:auto; touch-action:none; user-select:none; border-radius:inherit }
.maker p { margin:0; color:#705d4c; font-size:13px }
.maker [role=alert] { color:#8c2431 }
.submit { width:100%; min-height:48px; background:#74283c; color:white; font-size:16px }
@media(max-width:380px) {
  .maker { gap:6px }
  .tools { font-size:13px }
  .tools button { padding:0 6px }
}
</style>

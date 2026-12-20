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
          <button :aria-pressed="mode === 'draw'" :disabled="blocked || drawing" @click="mode='draw'">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 16 16 4a3 3 0 0 1 4 4L8 20l-5 1 1-5Zm10-10 4 4M4 16l4 4"/></svg>
            Draw
          </button>
          <button :aria-pressed="mode === 'label'" :disabled="blocked || drawing" @click="editLabel">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 8V5h16v3M12 5v15m-4 0h8"/></svg>
            Label
          </button>
        </div>
        <div v-if="mode === 'draw'" class="history">
          <button aria-label="Undo stroke" :disabled="blocked || drawing || !cursor" @click="seek(cursor-1)">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 4 3 9l5 5M4 9h10a6 6 0 0 1 0 12h-4"/></svg>
          </button>
          <button aria-label="Redo stroke" :disabled="blocked || drawing || cursor === count" @click="seek(cursor+1)">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M16 4l5 5-5 5M20 9H10a6 6 0 0 0 0 12h4" /></svg>
          </button>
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
          @click="mode === 'draw' ? ink=color : labelInk=color">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 5 5L19 7"/></svg>
        </button>
      </div>
      <div class="paper">
        <div v-if="mode === 'draw' && !hasInk && !label.trim() && !drawing && !unavailable" class="guide" aria-hidden="true">
          <svg viewBox="0 0 110 43">
            <path d="M2 29q16-10 27-1t24 3C34 17 51-1 57 16 62-4 81 6 66 23Q48 43 39 29c-5-10 10-2 17 1q20 8 33-2 9-7 18-3"/>
          </svg>
          Draw here
        </div>
        <canvas ref="surface" :width="width" :height="height" :tabindex="mode === 'label' ? 0 : -1"
          :style="{ cursor: mode === 'draw' ? 'crosshair' : 'move' }" aria-label="Sticker canvas"
          @pointerdown="begin" @pointermove="move" @pointerup="end" @pointercancel="end"
          @lostpointercapture="end" @keydown="nudge"></canvas>
      </div>
      <p v-if="unavailable" role="alert">Your browser can’t draw stickers. You can still upload a PNG.</p>
      <p v-else-if="error" role="alert">{{ error }}</p>
      <p v-else>{{ mode === 'draw' ? 'The dotted paper stays off your sticker.' : 'Move the label by dragging or using the arrow keys.' }}</p>
    </div>
    <template #footer>
      <button class="submit" :disabled="blocked || drawing || (!hasInk && !label.trim())" @click="create">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
        {{ busy ? 'Making sticker…' : 'Add sticker' }}
      </button>
    </template>
  </AppSheet>
</template>

<style scoped>
.maker { display:grid; gap:10px; color:#553e30; font:14px/1.4 'Inter',sans-serif }
.tools,.modes,.history,.palette { display:flex; align-items:center }
.tools { justify-content:space-between; gap:6px; flex-wrap:wrap }
button,input,select { font:inherit; color:inherit; border:0; background:none; min-height:44px }
button { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-width:44px; padding:0 12px; border-radius:8px; cursor:pointer }
button:disabled { cursor:default; opacity:.45 }
button:focus-visible,input:focus-visible,select:focus-visible,canvas:focus-visible { outline:2px solid #803a49; outline-offset:2px }
svg { width:18px; height:18px; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; fill:none }
.modes { border-radius:11px; background:#e9e1d2; padding:3px; gap:3px }
.modes button { flex:1; font-weight:600 }
.modes button[aria-pressed=true],.submit { color-scheme:light; background:#245e58; color:#fffdf6 }
.modes button:last-child[aria-pressed=true] { background:#8b3952 }
.history button[aria-label] { padding:0 }
.history button:last-child { color:#853447 }
.history button:enabled:hover,.modes button:enabled[aria-pressed=false]:hover { background:#fffaf0 }
.weight { display:grid; align-items:center; grid-template-columns:auto minmax(0,1fr) 28px; gap:12px }
.weight span { border-radius:50%; aspect-ratio:1; justify-self:center }
input[type=range] { width:100%; min-width:0; accent-color:#28625e; cursor:pointer }
select,input[type=text] { border:1px solid #c8b496; border-radius:8px; background:#fffbf3; padding:8px; font-size:16px }
input[type=text] { min-width:0; width:100% }
.palette,.paper { color-scheme:light; --theme-light-surface:initial }
.palette { justify-content:space-around; background:#f8efde; border:1px solid #d8c8ad; border-radius:12px; margin-bottom:4px }
.palette button { padding:0; position:relative; flex:1; min-width:0 }
.palette button::before { content:''; width:28px; aspect-ratio:1; border-radius:50%; background:currentColor }
.palette button[aria-pressed=true]::before { outline:2px solid #4e392d; outline-offset:2px }
.palette button svg { position:absolute; color:#fff; stroke-width:3; visibility:hidden }
.palette button[aria-pressed=true] svg { visibility:visible }
.paper {
  position:relative; border:1px solid #d8c8ad; border-radius:4px;
  background:radial-gradient(#d9cebb .8px,transparent 1px) center / 15px 15px #fffdf7;
  box-shadow:0 3px 0 -1px #f3e6cf,0 5px 10px -5px #52322340;
}
.paper::before {
  content:''; position:absolute; top:-7px; left:calc(50% - 32px);
  width:64px; height:14px; transform:rotate(-3deg); pointer-events:none;
  background:repeating-linear-gradient(45deg,#9abca5c9 0 5px,#c5dbcdd9 5px 10px);
}
.guide { position:absolute; inset:0; display:grid; place-content:center; justify-items:center; pointer-events:none; color:#805d4a; font:22px/1.2 'Caveat',cursive }
.guide svg { width:90px; height:36px; color:#a04756; transform:rotate(-5deg) }
canvas { display:block; width:100%; height:auto; touch-action:none; user-select:none; border-radius:inherit }
.maker p { margin:0; color:#705d4c; font-size:13px; text-align:center }
.maker [role=alert] { color:#8c2431 }
.submit { width:100%; min-height:48px; font:600 15px 'Inter',sans-serif }
.submit:enabled:hover { background:#184842 }
@media(max-width:450px) {
  .maker { gap:6px }
  .tools { font-size:13px; gap:2px }
  .modes { flex:1 }
  .tools button { padding:0 6px }
  .history { margin-left:auto }
  .maker p { font-size:12px }
}
@media(max-width:385px) {
  .modes { flex-basis:100% }
  .history { width:100% }
  .history button:last-child { margin-left:auto }
  .tools select { width:100% }
}
</style>

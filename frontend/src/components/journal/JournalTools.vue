<script setup lang="ts">
import { computed, ref } from 'vue'
import { paperClasses } from '@/types/scrapbook'
import './journal-paper.css'
import AppSheet from '@/components/shared/AppSheet.vue'
import { appendBlock, editTask, starters, tasksIn, type Starter } from './journal-tools'

const props = defineProps<{ text: string; title: string; disabled?: boolean; hasArtwork: boolean }>()
const emit = defineEmits<{ 'update:text': [string]; 'update:title': [string]; design: [Starter]; write: [] }>()
const templates = ref(false), checklist = ref(false)
const selected = ref(starters[0])
const useStyle = ref(true)
const draft = ref(''), nextTask = ref('')
const tasks = computed(() => tasksIn(draft.value))
const saved = computed(() => tasksIn(props.text))
const completed = computed(() => tasks.value.filter(task => task.done).length)
function openTemplates() {
  useStyle.value = !props.hasArtwork
  templates.value = true
}
function applyStarter() {
  if (props.disabled) return
  if (!props.title.trim()) emit('update:title', selected.value.name)
  emit('update:text', appendBlock(props.text, selected.value.text))
  if (useStyle.value) emit('design', selected.value)
  emit('write')
  templates.value = false
}
function openTasks() {
  draft.value = props.text
  nextTask.value = ''
  checklist.value = true
}
function addTask() {
  if (!nextTask.value.trim()) return
  draft.value += (draft.value && !draft.value.endsWith('\n') ? '\n' : '') + '☐ ' + nextTask.value.trim()
  nextTask.value = ''
}
function finish() {
  if (props.disabled) return
  addTask()
  emit('update:text', draft.value)
  emit('write')
  checklist.value = false
}
</script>
<template>
  <button class="tool" :disabled="disabled" @click="openTemplates">
    <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3" width="15" height="14" rx="2"/><path d="M9 3v14m3-10h3m-3 4h3"/></svg>
    Templates
  </button>
  <button class="tool" :disabled="disabled" @click="openTasks">
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m2 5 2 2 3-4m-5 11 2 2 3-4m3-6h8m-8 9h8"/></svg>
    Checklist<span v-if="saved.length"> {{ saved.filter(t=>t.done).length }}/{{ saved.length }}</span>
  </button>
  <AppSheet v-if="templates" v-model="templates" title="Journal templates">
    <div class="gallery">
      <button v-for="item in starters" :key="item.name" :aria-pressed="selected.name===item.name" :class="paperClasses(item.paper)" @click="selected=item">
        <img :src="'/stickers-builtin/'+item.art+'.svg'" alt="" />
        <span>{{item.name}}</span>
        <svg v-if="selected.name===item.name" class="tick" aria-hidden="true" viewBox="0 0 20 20"><path d="m5 10 3 3 7-7"/></svg>
      </button>
    </div>
    <div class="sample" :class="useStyle ? paperClasses(selected.paper) : []">
      <img v-if="useStyle && !hasArtwork" :src="'/stickers-builtin/'+selected.accent+'.svg'" alt="" />
      <p aria-live="polite">{{selected.text}}</p>
    </div>
    <label class="design"><input type="checkbox" v-model="useStyle" />{{hasArtwork ? 'Use this paper and keep my decorations' : 'Include matching paper and stickers'}}</label>
    <template #footer>
      <button class="submit" :disabled="disabled" @click="applyStarter">{{text ? 'Append to story' : 'Use template'}}</button>
    </template>
  </AppSheet>
  <AppSheet v-if="checklist" v-model="checklist" title="Story checklist">
    <div class="overview">
      <img src="/stickers-builtin/checklist-01.svg" width="50" height="50" alt="" />
      <div>
        <p class="summary" role="status">{{tasks.length ? completed+' of '+tasks.length+' done' : 'Add tasks here or start a line in your story with [ ] and a space.'}}</p>
        <progress v-if="tasks.length" :value="completed" :max="tasks.length" aria-label="Checklist progress"/>
      </div>
    </div>
    <div v-for="task in tasks" :key="task.index" class="row">
      <input type="checkbox" :aria-label="'Complete '+task.label" :checked="task.done" @change="draft=editTask(draft,task.index,'toggle')"/>
      <input class="task" :aria-label="'Task on line '+(task.index+1)" :value="task.label" :class="{done:task.done}" @change="draft=editTask(draft,task.index,{label:($event.target as HTMLInputElement).value})"/>
      <button :aria-label="'Remove '+task.label" @click="draft=editTask(draft,task.index,'remove')"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M5 5l10 10M5 15 15 5"/></svg></button>
    </div>
    <form class="row" @submit.prevent="addTask">
      <input class="task" aria-label="New task" v-model="nextTask" placeholder="Add a task" maxlength="240"/>
      <button type="submit" :disabled="!nextTask.trim()">Add</button>
    </form>
    <template #footer>
      <button class="submit" :disabled="disabled" @click="finish">Apply to story</button>
    </template>
  </AppSheet>
</template>
<style scoped>
button{cursor:pointer;color:#673e32;font-size:14px;border:0;background:transparent;min-height:44px}
button:disabled{cursor:default;opacity:.5}
button:focus-visible,input:focus-visible{outline:2px solid #844451;outline-offset:2px}
.tool{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:6px 12px;border-radius:7px;font-weight:500;font-size:13px}
.tool:hover{background:#e5d9c7}
svg{width:18px;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}

.gallery{display:grid;gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))}
.gallery button{
  position:relative;display:flex;align-items:center;gap:10px;padding:8px 20px 8px 10px;
  border-radius:4px 8px 8px 4px;box-shadow:0 2px 4px #39261013,inset 0 0 0 1px #60432a26;
  color-scheme:light;background:var(--paper-tint);color:var(--paper-ink);
  text-align:left;font:600 17px/1.1 'Crimson Text',Georgia,serif
}
.gallery button[aria-pressed=true]{box-shadow:inset 0 0 0 2px #28625e}
.gallery img{width:46px;height:50px;object-fit:contain;transform:rotate(-6deg);filter:drop-shadow(0 2px 1px #39261026)}
.gallery button:nth-child(even) img{transform:rotate(6deg)}
.gallery .tick{position:absolute;right:5px;top:5px;border-radius:50%;background:#28625e;color:white;stroke-width:2}
.sample{
  position:relative;margin:20px 0 10px;padding:16px 20px;color-scheme:light;
  border-radius:3px 8px 8px 3px;box-shadow:0 2px 5px #3822121c,inset 0 0 0 1px #71503d26;
  color:var(--paper-ink,#493b32);background-color:var(--paper-tint,#fffaf0);
  background-image:var(--paper-mark,none);background-size:18px 18px
}
.sample::before{
  content:'';position:absolute;top:-7px;left:calc(50% - 33px);width:66px;height:14px;
  background:repeating-linear-gradient(115deg,#c3746777 0 5px,#ecaa9677 5px 10px);transform:rotate(-3deg)
}
.sample p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:17px/1.45 var(--paper-face,Georgia);background:var(--paper-rule,none) 0 0 / 100% 1lh}
.sample.paper-font-script p{font-size:20px}
.sample.paper-font-mono p{font-size:15px}
.sample img{float:right;width:48px;max-height:50px;margin:0 0 6px 6px;transform:rotate(9deg)}
.design,.row{display:flex;align-items:center;gap:10px;min-height:48px;font-size:14px}
.design{cursor:pointer}
input[type=checkbox]{width:21px;height:21px;flex:none;accent-color:#28625e;cursor:pointer}
.submit,form.row button{color-scheme:light;background:#28625e;border-radius:8px;color:#fffaf0;font:600 15px system-ui,sans-serif}
.submit{width:100%}
.submit:enabled:hover,form.row button:enabled:hover{background:#194d49}
.overview{display:flex;align-items:center;gap:14px;margin-bottom:12px;padding:14px;background:#96806514;border-radius:10px}
.overview img{transform:rotate(-6deg)}
.overview div{flex:1;min-width:0}
.summary{font:18px/1.35 'Crimson Text',Georgia,serif;margin:0}
progress{display:block;width:100%;height:8px;accent-color:#28625e;margin-top:8px}
div.row{border-bottom:1px solid #98734c44}
.row button{display:grid;place-items:center;min-width:44px;border-radius:8px}
div.row button:hover{background:#a53b5619;color:#87314a}
.task{flex:1;min-width:0;background:transparent;border:0;padding:10px 2px;font-size:16px;color:inherit}
.task.done{text-decoration:line-through;opacity:.75}
form.row{margin-top:14px}
form.row input{border:1px solid #98734c88;border-radius:8px;min-height:44px;padding-inline:12px}
form.row button{padding:0 16px}
@media(prefers-reduced-motion:no-preference) and (hover:hover){
  .gallery button{transition:transform .15s ease}
  .gallery button:hover{transform:translateY(-2px)}
}
@media(max-width:440px){
  .gallery button{flex-direction:column;text-align:center;padding:6px;gap:5px;font-size:16px}
  .gallery img{height:36px}
  .tool{padding:4px;font-size:12px;gap:4px}
}
@media(max-width:520px){.tool{flex-direction:column;gap:2px;padding:2px;font-size:12px}.tool span{display:none}}
</style>

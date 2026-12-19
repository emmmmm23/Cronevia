<script setup lang="ts">
import { computed, ref } from 'vue'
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
      <button v-for="item in starters" :key="item.name" :aria-pressed="selected.name===item.name" :class="item.paper.tint" @click="selected=item">
        <img :src="'/stickers-builtin/'+item.art+'.svg'" alt="" />
        {{item.name}}
      </button>
    </div>
    <p class="sample" aria-live="polite">{{selected.text}}</p>
    <label class="design"><input type="checkbox" v-model="useStyle" />{{hasArtwork ? 'Use this paper and keep my decorations' : 'Include matching paper and stickers'}}</label>
    <template #footer>
      <button class="submit" :disabled="disabled" @click="applyStarter">{{text ? 'Append to story' : 'Use template'}}</button>
    </template>
  </AppSheet>
  <AppSheet v-if="checklist" v-model="checklist" title="Story checklist">
    <p class="summary" role="status">{{tasks.length ? completed+' of '+tasks.length+' done' : 'Add tasks here or start a line in your story with [ ] and a space.'}}</p>
    <progress v-if="tasks.length" :value="completed" :max="tasks.length" aria-label="Checklist progress"/>
    <div v-for="task in tasks" :key="task.index" class="row">
      <input type="checkbox" :aria-label="'Complete '+task.label" :checked="task.done" @change="draft=editTask(draft,task.index,'toggle')"/>
      <input class="task" :aria-label="'Task on line '+(task.index+1)" :value="task.label" :class="{done:task.done}" @change="draft=editTask(draft,task.index,{label:($event.target as HTMLInputElement).value})"/>
      <button :aria-label="'Remove '+task.label" @click="draft=editTask(draft,task.index,'remove')">×</button>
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
.gallery{display:grid;gap:10px;grid-template-columns:repeat(3,minmax(0,1fr))}
.gallery button{display:grid;justify-items:center;align-content:start;gap:6px;padding:12px 5px;border:1px solid #cbbda7;border-radius:4px 9px 9px 4px;background:#f9edd7;box-shadow:inset 4px 0 #aa886644;font:17px/1.15 Georgia,serif}
.gallery .rose{background:#f5e0db}.gallery .sage{background:#e3eadc}.gallery .lilac{background:#ece4ed}.gallery .sky{background:#e0ebef}
.gallery button[aria-pressed=true]{outline:2px solid #81364a;outline-offset:1px}
.gallery img{width:76px;height:58px;object-fit:contain;transform:rotate(-6deg)}
.sample{margin:20px 0 10px;padding:14px 18px;white-space:pre-wrap;font:16px/1.5 Georgia,serif;background:#fffaf0;border-left:3px solid #c9b491}
.design,.row{display:flex;align-items:center;gap:10px;min-height:48px;font-size:14px}
input[type=checkbox]{width:21px;height:21px;flex:none;accent-color:#74283c}
.submit{width:100%;background:#74283c;border-radius:7px;color:#fffaf0;font-size:15px}
.summary{font:18px/1.5 Georgia,serif;margin:0 0 8px}
progress{width:100%;height:7px;accent-color:#65764c;margin-bottom:12px}
.row button{min-width:44px;font-size:16px;background:#efe6d6;border-radius:6px}
.task{flex:1;min-width:0;background:transparent;border:0;border-bottom:1px solid #d5c7b0;padding:10px 4px;font-size:16px;color:#513c2e}
.task.done{text-decoration:line-through;color:#746453}
form{margin-top:12px}
@media(max-width:440px){.gallery{grid-template-columns:1fr 1fr}.gallery button{font-size:15px}.gallery img{height:40px}.tool{padding:4px;font-size:12px;gap:4px}}
@media(max-width:520px){.tool{flex-direction:column;gap:2px;padding:2px;font-size:12px}.tool span{display:none}}
</style>

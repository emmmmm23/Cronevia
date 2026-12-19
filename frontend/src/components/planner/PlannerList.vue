<script setup lang="ts">
import { ref } from 'vue'
import { limits, type PlannerTask } from '@/types/planner-notes'
const props = defineProps<{ label: string; placeholder?: string; max?: number; disabled?: boolean }>()
const tasks = defineModel<PlannerTask[]>({ required: true })
const draft = ref('')
function add() {
  const text = draft.value.trim().slice(0, limits.task)
  if (!text || tasks.value.length >= (props.max ?? limits.tasksPerDay)) return
  tasks.value = [...tasks.value, { id: crypto.randomUUID(), text, done: false }]
  draft.value = ''
}
function toggle(id: string) { tasks.value = tasks.value.map(t => t.id === id ? { ...t, done: !t.done } : t) }
function remove(id: string) { tasks.value = tasks.value.filter(t => t.id !== id) }
</script>
<template>
  <div class="planner-list">
    <ul v-if="tasks.length">
      <li v-for="task in tasks" :key="task.id" :class="{ done: task.done }">
        <label><input type="checkbox" :checked="task.done" :disabled="disabled" @change="toggle(task.id)" /><span>{{ task.text }}</span></label>
        <button type="button" class="remove" :disabled="disabled" :aria-label="`Remove ${task.text}`" @click="remove(task.id)">×</button>
      </li>
    </ul>
    <form class="add" @submit.prevent="add">
      <input v-model="draft" :aria-label="label" :placeholder="placeholder ?? 'Add a task'" :maxlength="limits.task" :disabled="disabled || tasks.length >= (max ?? limits.tasksPerDay)" />
      <button type="submit" class="add-button" :disabled="disabled || !draft.trim()" :aria-label="label">＋</button>
    </form>
  </div>
</template>
<style scoped>
.planner-list ul{list-style:none;margin:0;padding:0}
.planner-list li{display:flex;align-items:flex-start;gap:4px;min-height:34px;border-bottom:1px solid #c9b99a66}
.planner-list label{flex:1;display:flex;align-items:flex-start;gap:9px;padding:6px 0;cursor:pointer;font:17px/1.35 'Crimson Text',Georgia,serif;color:#2f3a4f;min-width:0}
.planner-list label span{overflow-wrap:anywhere}
.planner-list input[type=checkbox]{appearance:none;flex:0 0 auto;width:17px;height:17px;margin-top:3px;border:1.5px solid #5e6b80;border-radius:1px;background:transparent;display:grid;place-items:center;cursor:pointer}
.planner-list input[type=checkbox]:checked{border-color:#3f6b52}
.planner-list input[type=checkbox]:checked::after{content:'✓';font:700 15px/1 Georgia,serif;color:#3f6b52;transform:translate(1px,-2px) rotate(-6deg)}
.planner-list .done span{text-decoration:line-through;text-decoration-color:#3f6b52;text-decoration-thickness:1.5px;color:#7d8697}
.remove{flex:0 0 auto;min-width:32px;min-height:32px;border:0;background:transparent;color:#9b8a70;font-size:18px;cursor:pointer;opacity:.55}
li:hover .remove,.remove:focus-visible{opacity:1}
.add{display:flex;align-items:center;gap:2px;border-bottom:1px solid #c9b99a66}
.add input{flex:1;min-width:0;min-height:36px;border:0;background:transparent;padding:4px 0;font:italic 16px/1.3 'Crimson Text',Georgia,serif;color:#2f3a4f}
.add input::placeholder{color:#a3927a}
.add input:focus{outline:none}
.add:focus-within{border-bottom-color:#2f4b7c}
.add-button{min-width:32px;min-height:32px;border:0;background:transparent;color:#2f4b7c;font-size:18px;cursor:pointer}
.add-button:disabled{opacity:.3;cursor:default}
.planner-list :is(button,input):focus-visible{outline:2px solid #2f4b7c;outline-offset:2px}
@media(hover:none){.remove{opacity:.8}}
</style>

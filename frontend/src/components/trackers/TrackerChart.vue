<script setup lang="ts">
import { computed } from 'vue'
import TrackerValueGrid from './TrackerValueGrid.vue'
import TrackerDayMemories from './TrackerDayMemories.vue'
import TrackerCalendarMemory from './TrackerCalendarMemory.vue'
import { dailyValue, displayValue, monthDays, onSchedule, type CreativeTracker, type TrackerLog } from '@/types/trackers'
const props=withDefaults(defineProps<{tracker:CreativeTracker;logs:TrackerLog[];month:string;today:string;yearly?:boolean;compact?:boolean;timezone?:string;selectedDate?:string}>(),{yearly:false,compact:false,timezone:'UTC',selectedDate:''})
const emit=defineEmits<{log:[date:string,fieldId?:string];notes:[date:string];saved:[date:string,logs:TrackerLog[]]}>()
const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const days=computed(()=>monthDays(props.month))
const byDay=computed(()=>new Map(days.value.map(day=>[day,props.logs.filter(l=>l.tracker_id===props.tracker.id&&l.log_date===day)])))
const dayLogs=(day:string)=>byDay.value.get(day)||[]
const dayHasMemory=(day:string)=>dayLogs(day).some(log=>log.values.note?.trim()||log.values.photo)
const value=(day:string)=>dailyValue(props.tracker,dayLogs(day))
const display=(day:string)=>displayValue(props.tracker,dayLogs(day))
const startOffset=computed(()=>new Date(props.month+'-01T12:00:00').getDay())
const habitGroup=computed(()=>props.tracker.kind==='custom'&&!props.tracker.config.multiple&&props.tracker.config.fields.length>0&&props.tracker.config.fields.every(f=>f.type==='checkbox'))
const habitField=(day:string,id:string)=>dayLogs(day).at(-1)?.values.fields?.[id]
const habitState=(day:string,id:string)=>day>props.today?'future':typeof habitField(day,id)==='boolean'?habitField(day,id)?'recorded':'zero':onSchedule(props.tracker,day)?'missing':'unscheduled'
const categoryColor=(logs:TrackerLog[])=>{
 const log=logs.at(-1)
 return (log?.config_snapshot??props.tracker.config).categories.find(c=>c.id===log?.values.category)?.color||'transparent'
}
const color=(day:string)=>props.tracker.kind==='category'?categoryColor(dayLogs(day)):props.tracker.design.accent
const state=(day:string)=>day>props.today?'future':!dayLogs(day).length?onSchedule(props.tracker,day)?'missing':'unscheduled':value(day)===0||value(day)===false?'zero':'recorded'
const label=(day:string)=>day+': '+(day>props.today?'Future date':display(day))+(state(day)==='unscheduled'?' · Not scheduled':'')
const year=computed(()=>Number(props.month.slice(0,4)))
const legend=computed(()=>{
 const items=[...props.tracker.config.categories]
 for(const log of props.logs.filter(l=>l.tracker_id===props.tracker.id)){
  const item=log.config_snapshot.categories.find(c=>c.id===log.values.category)
  if(item&&!items.some(c=>c.id===item.id&&c.color===item.color&&c.label===item.label))items.push({...item,id:item.id+'-'+item.color,label:item.label+' (earlier key)'})
 }
 return items
})
const yearColumns=computed(()=>Array.from({length:12},(_,i)=>{
 const month=year.value+'-'+String(i+1).padStart(2,'0')
 return {month,label:new Date(month+'-01T12:00:00').toLocaleDateString('en-PH',{month:'short'}),days:monthDays(month)}
}))
function yearCell(month:string,day:number){
 const date=month+'-'+String(day).padStart(2,'0'), logs=props.logs.filter(l=>l.tracker_id===props.tracker.id&&l.log_date===date)
 return {date,exists:day<=monthDays(month).length,color:categoryColor(logs),label:displayValue(props.tracker,logs),logged:logs.length>0}
}
</script>
<template>
 <figure class="tracker-chart" :class="{compact}" :style="{'--tracker-accent':tracker.design.accent}">
  <template v-if="yearly&&tracker.kind==='category'">
   <div class="year-key"><span v-for="category in legend" :key="category.id"><i :style="{background:category.color}"></i>{{category.label}}</span></div>
   <div class="year-pixels" role="img" :aria-label="tracker.name+' in '+year+'. Use Log a day to edit a date.'">
    <div class="year-numbers"><span></span><span v-for="day in 31" :key="day">{{day}}</span></div>
    <div v-for="column in yearColumns" :key="column.month" class="year-column"><strong>{{column.label}}</strong><span v-for="day in 31" :key="day" class="year-pixel" :class="{invalid:!yearCell(column.month,day).exists,unlogged:!yearCell(column.month,day).logged}" :style="{background:yearCell(column.month,day).color}" :title="yearCell(column.month,day).date+': '+yearCell(column.month,day).label"></span></div>
   </div>
   <figcaption>One square, one day. Empty paper means not logged. Impossible dates are crossed out.</figcaption>
  </template>
  <template v-else-if="habitGroup">
   <section v-for="field in tracker.config.fields" :key="field.id" class="habit-group"><h4>{{field.label}} <span>?</span></h4><div class="calendar-weekdays" aria-hidden="true"><span v-for="(d,i) in weekdays" :key="i">{{d}}</span></div><div class="habit-calendar" :class="{'has-memories':!compact&&days.some(dayHasMemory)}"><span v-for="i in startOffset" :key="'blank'+i"></span><button v-for="day in days" :key="day" type="button" :aria-current="day===today?'date':undefined" :class="[habitState(day,field.id),{'memory-day':!compact&&dayHasMemory(day)}]" :disabled="day>today||compact||tracker.archived" :style="{'--cell-color':tracker.design.accent}" :aria-label="day+' · '+field.label+': '+(habitField(day,field.id)===true?'Yes':habitField(day,field.id)===false?'No':'Not logged')" @click="emit('log',day,field.id)"><span>{{Number(day.slice(-2))}}</span><strong>{{habitField(day,field.id)===true?'✓':habitField(day,field.id)===false?'No':'·'}}</strong><TrackerCalendarMemory v-if="!compact&&dayHasMemory(day)" :date="day" :logs="dayLogs(day)" /><span v-if="dayHasMemory(day)" class="calendar-memory" aria-label="Note or photo saved">✧</span></button></div></section><figcaption>Log each habit separately. A dot means you haven’t answered yet.</figcaption>
  </template>
  <TrackerValueGrid v-else-if="['sleep','steps','duration','quantity','count'].includes(tracker.kind)" :tracker="tracker" :logs="logs" :month="month" :today="today" :compact="compact" :timezone="timezone" :selected-date="selectedDate" @log="emit('notes',$event)" @saved="(date,rows)=>emit('saved',date,rows)" />
  <template v-else>
   <div class="calendar-weekdays" aria-hidden="true"><span v-for="(d,i) in weekdays" :key="i">{{d}}</span></div>
   <div class="habit-calendar" :class="{'has-memories':!compact&&days.some(dayHasMemory)}"><span v-for="i in startOffset" :key="'blank'+i"></span><button v-for="day in days" :key="day" type="button" :aria-current="day===today?'date':undefined" :class="[state(day),{'memory-day':!compact&&dayHasMemory(day)}]" :disabled="day>today||compact||tracker.archived" :aria-label="label(day)" :style="{'--cell-color':color(day)}" @click="emit('log',day)"><span>{{Number(day.slice(-2))}}</span><strong>{{dayLogs(day).length?(tracker.kind==='habit'?(value(day)?'✓':'No'):tracker.kind==='category'?'●':String(dayLogs(day).length)):state(day)==='unscheduled'?'∕':'·'}}</strong><TrackerCalendarMemory v-if="!compact&&dayHasMemory(day)" :date="day" :logs="dayLogs(day)" /><span v-if="dayHasMemory(day)" class="calendar-memory" aria-label="Note or photo saved">✧</span></button></div>
   <div v-if="tracker.kind==='category'" class="year-key"><span v-for="category in legend" :key="category.id"><i :style="{background:category.color}"></i>{{category.label}}</span></div>
   <figcaption class="calendar-key">
    <span v-if="tracker.kind==='habit'">✓ Yes</span>
    <span v-if="tracker.kind==='habit'">No</span>
    <span v-if="tracker.kind==='custom'">Number of entries</span>
    <span>· Not logged</span>
    <span>∕ Not scheduled</span>
    <span v-if="days.some(dayHasMemory)">✧ Note or photo</span>
   </figcaption>
  </template>
  <TrackerDayMemories v-if="!compact" :tracker-id="tracker.id" :month="month" :logs="logs" />
 </figure>
</template>
<style scoped>
.tracker-chart {
  --ink: #393d35;
  --pencil: #606455;
  --accent-ink: color-mix(in srgb, var(--tracker-accent) 60%, #182420);
  --stock: var(--paper-color, #fffdf3);
  --rule: color-mix(in srgb, var(--pencil) 32%, transparent);
  margin: 0;
  min-width: 0;
  color: var(--ink);
}
.calendar-weekdays, .habit-calendar, .year-key, .year-pixels, figcaption {
  font: 500 13px/1.45 Inter, sans-serif;
}
.habit-group { margin-bottom: 24px }
.habit-group h4 {
  max-width: 840px;
  margin: 0 auto 6px;
  font: 600 26px/1.15 Caveat, cursive;
  color: var(--accent-ink);
  overflow-wrap: anywhere;
}
.calendar-weekdays, .habit-calendar {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: clamp(3px, 1%, 8px);
  max-width: 840px;
  margin-inline: auto;
}
.calendar-weekdays {
  margin-bottom: 8px;
  padding-block: 6px;
  background: color-mix(in srgb, var(--tracker-accent) 12%, var(--stock));
  color: var(--accent-ink);
  border-block: 1px solid var(--rule);
  text-align: center;
  font-weight: 700;
}
.habit-calendar {
  container-type: inline-size;
  row-gap: 6px;
  font-variant-numeric: tabular-nums;
}
.habit-calendar button {
  --stamp: color-mix(in srgb, var(--cell-color) 55%, #182420);
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  min-height: clamp(54px, 11cqi, 92px);
  padding: clamp(4px, 1cqi, 8px);
  border: 1px solid var(--rule);
  border-radius: 6px;
  background: color-mix(in srgb, var(--stock) 85%, transparent);
  color: var(--ink);
  font: inherit;
  cursor: pointer;
}
.habit-calendar button > span:first-child {
  align-self: flex-start;
  font-size: clamp(12px, 2cqi, 16px);
  font-weight: 650;
  line-height: 1.25;
}
.habit-calendar strong {
  display: grid;
  place-items: center;
  margin-block: auto;
  font: 700 clamp(18px, 3.8cqi, 30px)/1 Inter, sans-serif;
  color: var(--pencil);
}
.habit-calendar .recorded {
  background: color-mix(in srgb, var(--cell-color) 24%, var(--stock));
  border-color: color-mix(in srgb, var(--cell-color) 76%, var(--ink));
}
.recorded strong {
  color: var(--stamp);
  transform: rotate(-6deg);
}
.habit-calendar:has(+ .year-key) .recorded strong {
  color: var(--cell-color);
  -webkit-text-stroke: 1px var(--stamp);
}
.habit-calendar .zero {
  background: color-mix(in srgb, var(--stock) 89%, #93704c);
  border-style: dashed;
  border-color: #9c9079;
}
.zero strong { font-size: clamp(12px, 2.5cqi, 18px) }
.habit-calendar .future { background: transparent; color: #767769 }
.future strong { visibility: hidden }
.habit-calendar .unscheduled {
  background: repeating-linear-gradient(135deg, transparent 0 5px, #988d741c 5px 6px);
}
.habit-calendar [aria-current="date"] {
  box-shadow: inset 0 0 0 2px var(--accent-ink);
  border-color: var(--accent-ink);
}
.habit-calendar button:disabled { cursor: default }
.habit-calendar button:enabled:hover {
  border-color: var(--accent-ink);
  box-shadow: 0 2px 0 var(--accent-ink);
}
.habit-calendar button:focus-visible {
  outline: 2px solid var(--accent-ink);
  outline-offset: 1px;
}
.has-memories button { gap: 4px }
.has-memories strong { margin-block: 0 }
.calendar-memory {
  position: absolute;
  right: 5px;
  top: 4px;
  font-size: 16px;
  line-height: 1;
  color: var(--accent-ink);
}
.compact .habit-calendar button { min-height: 44px; padding: 4px }
.compact strong { font-size: 15px }
.compact .calendar-weekdays { font-size: 11px }
@container (max-width: 390px) {
  .calendar-memory { font-size: 11px; right: 2px }
  .habit-calendar button { padding-inline: 2px }
}
.year-key, .calendar-key {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
}
.year-key { margin: 12px auto; max-width: 840px }
.year-key > span { display: flex; align-items: center; gap: 6px; overflow-wrap: anywhere }
.year-key i {
  flex: 0 0 15px;
  height: 15px;
  border: 1px solid var(--rule);
  border-radius: 4px;
}
.year-pixels {
  display: grid;
  grid-template-columns: 21px repeat(12, minmax(0, 1fr));
  column-gap: 2px;
  text-align: center;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.year-column, .year-numbers {
  display: grid;
  grid-template-rows: 24px repeat(31, 18px);
  row-gap: 2px;
}
.year-column strong { color: var(--accent-ink) }
.year-pixel { border: 1px solid var(--rule); border-radius: 3px }
.year-pixel.unlogged { background: var(--stock) !important }
.year-pixel.invalid {
  background: repeating-linear-gradient(135deg, transparent 0 3px, #aaa28d66 3px 4px) !important;
}
.tracker-chart figcaption {
  margin: 14px auto 0;
  max-width: 840px;
  color: var(--pencil);
  font-size: 12px;
}
@media (max-width: 650px) {
  .calendar-weekdays { font-size: 11px }
  .year-pixels { column-gap: 1px; font-size: 10px }
}
</style>

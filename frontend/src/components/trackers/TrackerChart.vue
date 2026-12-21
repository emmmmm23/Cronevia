<script setup lang="ts">
import { computed } from 'vue'
import TrackerValueGrid from './TrackerValueGrid.vue'
import TrackerDayMemories from './TrackerDayMemories.vue'
import TrackerCalendarMemory from './TrackerCalendarMemory.vue'
import { dailyValue, displayValue, monthDays, onSchedule, type CreativeTracker, type TrackerLog } from '@/types/trackers'
const props=withDefaults(defineProps<{tracker:CreativeTracker;logs:TrackerLog[];month:string;today:string;yearly?:boolean;compact?:boolean;timezone?:string;selectedDate?:string}>(),{yearly:false,compact:false,timezone:'UTC',selectedDate:''})
const emit=defineEmits<{log:[date:string,fieldId?:string];notes:[date:string];saved:[date:string,logs:TrackerLog[]]}>()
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
   <section v-for="field in tracker.config.fields" :key="field.id" class="habit-group"><h4>{{field.label}} <span>?</span></h4><div class="calendar-weekdays" aria-hidden="true"><span v-for="(d,i) in ['S','M','T','W','T','F','S']" :key="i">{{d}}</span></div><div class="habit-calendar" :class="{'has-memories':!compact&&days.some(dayHasMemory)}"><span v-for="i in startOffset" :key="'blank'+i"></span><button v-for="day in days" :key="day" type="button" :class="[habitState(day,field.id),{'memory-day':!compact&&dayHasMemory(day)}]" :disabled="day>today||compact||tracker.archived" :style="{'--cell-color':tracker.design.accent}" :aria-label="day+' · '+field.label+': '+(habitField(day,field.id)===true?'Yes':habitField(day,field.id)===false?'No':'Not logged')" @click="emit('log',day,field.id)"><span>{{Number(day.slice(-2))}}</span><strong>{{habitField(day,field.id)===true?'✓':habitField(day,field.id)===false?'No':'·'}}</strong><TrackerCalendarMemory v-if="!compact&&dayHasMemory(day)" :date="day" :logs="dayLogs(day)" /><span v-if="dayHasMemory(day)" class="calendar-memory" aria-label="Note or photo saved">✧</span></button></div></section><figcaption>Each habit keeps its own answer. A blank Coffee square says nothing about Gym, Walk, or Coke.</figcaption>
  </template>
  <TrackerValueGrid v-else-if="['sleep','steps','duration','quantity','count'].includes(tracker.kind)" :tracker="tracker" :logs="logs" :month="month" :today="today" :compact="compact" :timezone="timezone" :selected-date="selectedDate" @log="emit('notes',$event)" @saved="(date,rows)=>emit('saved',date,rows)" />
  <template v-else>
   <div class="calendar-weekdays" aria-hidden="true"><span v-for="(d,i) in ['S','M','T','W','T','F','S']" :key="i">{{d}}</span></div>
   <div class="habit-calendar" :class="{'has-memories':!compact&&days.some(dayHasMemory)}"><span v-for="i in startOffset" :key="'blank'+i"></span><button v-for="day in days" :key="day" type="button" :class="[state(day),{'memory-day':!compact&&dayHasMemory(day),'is-today':day===today}]" :disabled="day>today||compact||tracker.archived" :aria-label="label(day)" :style="{'--cell-color':color(day)}" @click="emit('log',day)"><span>{{Number(day.slice(-2))}}</span><strong>{{dayLogs(day).length?(tracker.kind==='habit'?(value(day)?'✓':'No'):tracker.kind==='category'?'●':String(dayLogs(day).length)):state(day)==='unscheduled'?'∕':'·'}}</strong><TrackerCalendarMemory v-if="!compact&&dayHasMemory(day)" :date="day" :logs="dayLogs(day)" /><span v-if="dayHasMemory(day)" class="calendar-memory" aria-label="Note or photo saved">✧</span></button></div>
   <div v-if="tracker.kind==='category'" class="year-key"><span v-for="category in legend" :key="category.id"><i :style="{background:category.color}"></i>{{category.label}}</span></div>
   <figcaption>✓ / color = logged · No = recorded no · dot = not logged · slash = not scheduled.</figcaption>
  </template>
  <TrackerDayMemories v-if="!compact" :tracker-id="tracker.id" :month="month" :logs="logs" />
 </figure>
</template>
<style scoped>
.tracker-chart{margin:0;min-width:0;background-color:var(--paper-color,#fffdf3);--chart-grid:#b5b49e55}
.tracker-chart button{color:#514b40;cursor:pointer}.tracker-chart button:disabled{cursor:default}
.tracker-chart button:focus-visible{outline:2px solid #74283c;outline-offset:2px;z-index:2}
.tracker-chart figcaption{font:11px/1.65 'Inter',sans-serif;color:#837a65;margin:15px 0 0}
.calendar-weekdays,.habit-calendar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}
.calendar-weekdays span{text-align:center;font:13px 'Caveat',cursive;color:#7e7b68;padding:7px}
.habit-calendar button{min-height:53px;display:grid;place-items:center;padding:5px 2px;border:1px solid #bbbba285;border-radius:3px;background:#fffdf449;font:16px 'Caveat',cursive}
.habit-calendar button span{font-size:12px;justify-self:start;padding-left:5px}.habit-calendar button strong{font-weight:400;line-height:1.05}
.habit-calendar .recorded{background:color-mix(in srgb,var(--cell-color) 36%,#fffdf3);border:1px solid var(--cell-color)}
.habit-calendar .zero{background:#e8e3d780;border-style:dashed}.habit-calendar .future{opacity:.42}
.habit-calendar .unscheduled{background:repeating-linear-gradient(135deg,transparent 0 4px,#bbb49d22 4px 5px);color:#aaa28e}
.year-key{display:flex;flex-wrap:wrap;gap:10px 15px;margin:12px 0 18px}.year-key>span{display:flex;align-items:center;gap:6px;font:12px 'Caveat',cursive}
.year-key i{display:inline-block;width:12px;height:12px;border:1px solid #77705c88}
.year-pixels{display:grid;grid-template-columns:21px repeat(12,minmax(0,1fr));border-bottom:1px solid #aba68e;min-width:0;background:var(--paper-color,#fffdf3)}
.year-column,.year-numbers{display:grid;grid-template-rows:24px repeat(31,17px)}.year-column strong{font:12px 'Caveat',cursive;text-align:center}
.year-numbers span{font:11px 'Caveat',cursive;align-self:center;text-align:center}.year-pixel{border:1px solid #a7aa9166;min-width:0}
.year-pixel.unlogged{background:var(--paper-color,#fffdf3)!important}.year-pixel.invalid{background:repeating-linear-gradient(135deg,transparent 0 3px,#aaa28d55 3px 4px)!important}
.compact .habit-calendar button{min-height:44px}
@media(max-width:650px){.habit-calendar button{min-height:44px}.year-column strong{font-size:10px}.year-key>span{font-size:14px}}
</style>
<style scoped>.habit-group{margin:0 0 25px}.habit-group h4{margin:0 0 4px;font:600 27px 'Caveat',cursive;color:var(--tracker-accent);letter-spacing:.04em;text-transform:uppercase}.habit-group h4 span{font-weight:400;opacity:.6}.compact .habit-group h4{font-size:23px}</style>

<style scoped>
.calendar-weekdays,.habit-calendar{max-width:840px;margin-inline:auto}
.tracker-chart:not(.compact) .habit-calendar button{position:relative;min-height:54px;aspect-ratio:1.15}
.habit-group h4{max-width:840px;margin-inline:auto}
.habit-calendar .calendar-memory{position:absolute;right:6px;bottom:4px;padding:0;font:16px/1 Inter,sans-serif;color:#795238}
@media(max-width:650px){.tracker-chart:not(.compact) .habit-calendar button{min-height:52px;aspect-ratio:auto}.habit-calendar .calendar-memory{font-size:12px;right:3px;bottom:4px}.calendar-weekdays,.habit-calendar{gap:4px}}
</style>

<style scoped>
.tracker-chart:not(.compact) .habit-calendar.has-memories button{aspect-ratio:auto;min-height:98px;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;text-align:left;gap:6px;padding:8px 7px 18px}
.habit-calendar.has-memories button>span:first-child{align-self:flex-start}.habit-calendar.has-memories button>strong{align-self:center;font-size:18px}
.habit-calendar button>.calendar-cell-memory{width:100%;padding:0;justify-self:stretch;align-self:start}
@media(max-width:650px){.tracker-chart:not(.compact) .habit-calendar.has-memories button{min-height:54px;padding:6px 3px 16px;gap:4px}.habit-calendar.has-memories button>span:first-child{padding-left:0;font-size:12px}.habit-calendar.has-memories button>strong{font-size:15px}}
</style>

<style scoped>
/* Calendar dates read like a stamp card: a printed date in the corner, and a round ink stamp
   in the tracker's own colour once the day is logged. */
.tracker-chart figcaption{font:13px/1.6 Inter,sans-serif;color:#5f5444}
.calendar-weekdays span{font:600 15px/1 'Big Shoulders Display','Arial Narrow',sans-serif;letter-spacing:.06em;color:#5f5444}
.habit-calendar button{border:1.5px solid #b9b39c99;border-radius:6px;background:color-mix(in srgb,var(--paper-color,#fffdf3) 70%,#fff)}
.habit-calendar button:not(:disabled):hover{border-color:var(--tracker-accent);background:color-mix(in srgb,var(--tracker-accent) 8%,var(--paper-color,#fffdf3))}
.habit-calendar button>span:first-child{font:600 14px/1 'Big Shoulders Display','Arial Narrow',sans-serif;color:#4a4236}
.habit-calendar button>strong{color:#a49c87}
.habit-calendar .recorded{background:color-mix(in srgb,var(--cell-color) 14%,var(--paper-color,#fffdf3));border-color:color-mix(in srgb,var(--cell-color) 70%,#fff)}
.habit-calendar .recorded>strong{display:grid;place-items:center;min-width:2em;height:2em;padding:0 .3em;border-radius:999px;background:var(--cell-color);color:#fffaf0;font:600 17px/1 Inter,sans-serif;transform:rotate(-8deg);box-shadow:inset 0 0 0 2px #ffffff55,0 1px 0 #0003}
.habit-calendar .zero>strong{display:grid;place-items:center;min-width:2em;height:2em;padding:0 .35em;border-radius:999px;border:2px dashed #8b8270;color:#6b6252;font:600 14px/1 Inter,sans-serif;transform:rotate(6deg)}
.compact .habit-calendar .recorded>strong,.compact .habit-calendar .zero>strong{min-width:1.6em;height:1.6em;font-size:13px}
.habit-calendar button.is-today{border:2px solid #c2412d;box-shadow:0 0 0 3px #c2412d22}
.habit-calendar button.is-today>span:first-child{color:#c2412d}
@media(max-width:650px){.habit-calendar .recorded>strong,.habit-calendar .zero>strong{min-width:1.6em;height:1.6em;font-size:13px}.habit-calendar button>span:first-child{font-size:13px}}
</style>

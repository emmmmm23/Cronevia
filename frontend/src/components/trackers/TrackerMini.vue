<script setup lang="ts">
import { computed } from 'vue'
import { dailyValue, monthDays, type CreativeTracker, type TrackerLog } from '@/types/trackers'
import { directGridKinds } from '@/types/tracker-grid'

const props = defineProps<{tracker:CreativeTracker; logs:TrackerLog[]; month:string; today:string}>()
const measured = computed(() => directGridKinds.includes(props.tracker.kind))
const offset = computed(() => new Date(props.month + '-01T00:00:00Z').getUTCDay() + 1)
const days = computed(() => {
  const groups = new Map<string, TrackerLog[]>()
  for (const log of props.logs) {
    if (log.tracker_id !== props.tracker.id || !log.log_date.startsWith(props.month)) continue
    const list = groups.get(log.log_date) || []
    list.push(log)
    groups.set(log.log_date, list)
  }
  return monthDays(props.month).map(date => {
    const entries = groups.get(date) || []
    const value = dailyValue(props.tracker, entries)
    const palette = entries.at(-1)?.config_snapshot?.categories ?? props.tracker.config.categories
    const color = props.tracker.kind === 'category' ? palette.find(c => c.id === value)?.color : undefined
    return { date, value, color, logged: entries.length > 0 }
  })
})
const peak = computed(() => Math.max(0, ...days.value.map(day => Number(day.value))) || 1)
</script>

<template>
  <span v-if="measured" class="spark" aria-hidden="true">
    <span v-for="(day,i) in days" :key="day.date" :class="{logged:day.logged,current:day.date===today}">
      <i v-if="day.logged" :style="{height:Math.max(0,Number(day.value)/peak*100)+'%'}" />
      <b v-if="i===0 || i===7 || i===14 || i===21 || i===days.length-1">{{i+1}}</b>
    </span>
  </span>
  <span v-else class="stamps" aria-hidden="true">
    <b v-for="(d,i) in 'SMTWTFS'" :key="i">{{d}}</b>
    <i v-for="(day,i) in days" :key="day.date" :style="{gridColumnStart:i===0?offset:undefined,'--spot':day.color}"
      :class="{logged:day.logged,negative:day.value===false,current:day.date===today}">
      {{i+1}}
    </i>
  </span>
</template>

<style scoped>
.stamps,.spark{
  width:100%;display:grid;gap:3px;color:var(--ink);font-variant-numeric:tabular-nums;
  --paint:color-mix(in srgb,var(--ink-accent) 72%,var(--ink));
}
.stamps{grid-template-columns:repeat(7,minmax(0,1fr));justify-items:center}
.stamps b,.stamps i,.spark b{font:550 13px/26px Inter,sans-serif;position:relative}
.stamps b,.spark b{color:var(--soft);font-size:11px}
.stamps i{isolation:isolate;width:30px;text-align:center}
.stamps .logged:before{
 content:'';position:absolute;inset:0;z-index:-1;background:var(--spot,var(--ink-accent));
 border-radius:53% 46% 55% 47%;transform:rotate(-9deg);opacity:.36
}
.stamps .logged:nth-child(3n):before{border-radius:43% 53% 47% 57%;transform:rotate(11deg)}
.stamps .logged:not(.negative){font-weight:750}
.stamps .negative:before{background:none;border-bottom:2px solid;inset:47% 18% auto;opacity:.8;transform:rotate(-30deg)}
.stamps .current{outline:1.7px solid currentColor;border-radius:50%}
.spark{
 grid-auto-flow:column;grid-auto-columns:1fr;align-items:end;margin:16px 0 27px;height:130px;
 background:repeating-linear-gradient(to top,var(--border) 0 1px,transparent 1px 25%);
 border-bottom:1px solid var(--border)
}
.spark>span{position:relative;height:100%;display:flex;align-items:end}
.spark i{display:block;width:100%;min-height:4px;background:var(--paint);border-radius:6px 6px 1px 1px}
.spark b{white-space:nowrap;position:absolute;top:100%;left:50%;transform:translateX(-50%)}
.spark .current{border-bottom:3px solid var(--ink)}
</style>

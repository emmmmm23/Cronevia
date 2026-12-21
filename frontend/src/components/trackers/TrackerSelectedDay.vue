<script setup lang="ts">
import {computed} from 'vue'
const props=defineProps<{date:string}>()
const day=computed(()=>new Date(props.date+'T12:00:00'))
const label=computed(()=>day.value.toLocaleDateString('en-PH',{weekday:'long',month:'long',day:'numeric',year:'numeric'}))
const month=computed(()=>day.value.toLocaleDateString('en-PH',{month:'short'}))
const weekday=computed(()=>day.value.toLocaleDateString('en-PH',{weekday:'short'}))
</script>
<template><div class="selected-day"><div class="tear-off" aria-hidden="true"><b>{{month}}</b><strong>{{day.getDate()}}</strong><i>{{weekday}}</i></div><span>Selected day</span><time :datetime="date">{{label}}</time></div></template>
<style scoped>
/* A tear-off calendar page: red month band, big day number, perforated top */
.selected-day{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:2px 16px;padding-bottom:16px;border-bottom:1px solid #ded3be;color:#544c40}
.selected-day>span{align-self:end;font:12px/1.5 Inter,sans-serif;color:#8e7f68}
.selected-day time{align-self:start;font:22px/1.3 'Crimson Text',Georgia,serif}
.tear-off{grid-row:span 2;position:relative;display:grid;justify-items:center;width:72px;overflow:hidden;border:2px solid #1d2340;border-radius:12px;background:#fffaf0;box-shadow:0 4px 0 #1d2340;rotate:-4deg;color-scheme:light;--theme-light-surface:initial}
.tear-off b{display:block;width:100%;padding:5px 0 3px;background:#d94a2b;border-bottom:2px solid #1d2340;color:#fffaf0;font:800 14px/1 'Big Shoulders Display',Inter,sans-serif;letter-spacing:.06em;text-align:center}
.tear-off strong{font:800 34px/1.05 'Big Shoulders Display',Inter,sans-serif;color:#1d2340;padding-top:2px}
.tear-off i{padding-bottom:6px;font:600 12px/1 Inter,sans-serif;font-style:normal;color:#4a3b2c}
.tear-off::before{content:"";position:absolute;top:-4px;left:8px;right:8px;height:8px;background:radial-gradient(circle,#1d2340 0 2.5px,transparent 3px) 0 0/12px 8px repeat-x}
</style>

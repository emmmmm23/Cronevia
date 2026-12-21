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
/* A small desk-calendar page: oxblood month band, serif day number */
.selected-day{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:2px 16px;padding-bottom:16px;border-bottom:1px solid #ded3be;color:#544c40}
.selected-day>span{align-self:end;font:12px/1.5 Inter,sans-serif;color:#8e7f68}
.selected-day time{align-self:start;font:22px/1.3 'Crimson Text',Georgia,serif}
.tear-off{grid-row:span 2;display:grid;justify-items:center;width:66px;overflow:hidden;border:1px solid #bfa97c;border-radius:8px;background:#fffcf5;box-shadow:0 8px 16px -10px #3b291b99;color-scheme:light;--theme-light-surface:initial}
.tear-off b{display:block;width:100%;padding:4px 0 3px;background:#7a2e2a;color:#f7efdc;font:500 12px/1.1 Inter,sans-serif;text-align:center}
.tear-off strong{font:400 32px/1.1 'IM Fell English',Georgia,serif;color:#1f2a44;padding-top:2px}
.tear-off i{padding-bottom:6px;font:500 12px/1 Inter,sans-serif;font-style:normal;color:#5b4834}
</style>

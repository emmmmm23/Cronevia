<script setup lang="ts">
import {computed,onBeforeUnmount,ref,watch} from 'vue'
import {trackerAssetUrl} from '@/services/trackers.service'
import type {TrackerLog} from '@/types/trackers'
const props=defineProps<{date:string;logs:TrackerLog[]}>()
const note=computed(()=>props.logs.map(log=>log.values.note?.trim()).filter(Boolean).join(' · '))
const photo=computed(()=>props.logs.find(log=>log.values.photo)?.values.photo||'')
const label=computed(()=>new Date(props.date+'T12:00:00').toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'}))
const url=ref(''),failed=ref(false)
let generation=0
watch(photo,async path=>{
 const current=++generation;url.value='';failed.value=false
 if(!path)return
 try{const signed=await trackerAssetUrl(path);if(current===generation)url.value=signed}catch{if(current===generation)failed.value=true}
},{immediate:true})
onBeforeUnmount(()=>generation++)
</script>
<template>
 <span class="calendar-cell-memory">
  <img v-if="photo&&url&&!failed" class="calendar-photo" :src="url" :alt="'Photo for '+label" loading="lazy" decoding="async" @error="failed=true"/>
  <span v-else-if="photo" class="calendar-photo-state">{{failed?'Photo unavailable':'Opening photo…'}}</span>
  <span v-if="note" class="calendar-note" :title="note">{{note}}</span>
 </span>
</template>
<style scoped>
.calendar-cell-memory {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  text-align: left;
  color: #393d35;
}
.calendar-photo {
  box-sizing: border-box;
  width: 100%;
  aspect-ratio: 4 / 3;
  max-height: 80px;
  object-fit: cover;
  border: 2px solid #fffdf7;
  border-radius: 3px;
  box-shadow: 0 1px 2px #38270933;
}
.calendar-note, .calendar-photo-state {
  overflow-wrap: anywhere;
  white-space: normal;
  font: 500 12px/1.4 Inter, sans-serif;
}
.calendar-note {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
}
.calendar-photo-state { color: #615442; font-size: 11px }
@media (max-width: 650px) {
  .calendar-photo { aspect-ratio: 1; border-width: 1px }
  .calendar-note, .calendar-photo-state { font-size: 11px }
}
</style>

<script setup lang="ts">
import {computed,onBeforeUnmount,ref,watch} from 'vue'
import {trackerAssetUrl} from '@/services/trackers.service'
import type {TrackerLog} from '@/types/trackers'
const props=defineProps<{trackerId:string;month:string;logs:TrackerLog[]}>()
const entries=computed(()=>props.logs.filter(log=>log.tracker_id===props.trackerId&&log.log_date.startsWith(props.month)&&(log.values.note?.trim()||log.values.photo)).sort((a,b)=>a.log_date.localeCompare(b.log_date)||a.created_at.localeCompare(b.created_at)))
const urls=ref<Record<string,string>>({}),failed=ref<Record<string,boolean>>({})
const label=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'})
let generation=0
async function loadPhotos(){
 const current=++generation;urls.value={};failed.value={}
 const paths=[...new Set(entries.value.map(log=>log.values.photo).filter((path):path is string=>!!path))]
 const results=await Promise.allSettled(paths.map(async path=>({path,url:await trackerAssetUrl(path)})))
 if(current!==generation)return
 results.forEach((result,index)=>{if(result.status==='fulfilled')urls.value[result.value.path]=result.value.url;else failed.value[paths[index]]=true})
}
watch(()=>[props.trackerId,props.month,...entries.value.map(log=>log.values.photo||'')].join('|'),()=>void loadPhotos(),{immediate:true})
onBeforeUnmount(()=>generation++)
</script>
<template>
 <section v-if="entries.length" class="day-memories" aria-label="Notes and photos">
  <h4>Notes &amp; photos</h4>
  <div class="day-memory-list"><article v-for="log in entries" :key="log.id" class="day-memory" :aria-label="'Kept on '+label(log.log_date)">
   <time :datetime="log.log_date">{{label(log.log_date)}}</time>
   <p v-if="log.values.note?.trim()">{{log.values.note}}</p>
   <figure v-if="log.values.photo"><img v-if="urls[log.values.photo]&&!failed[log.values.photo]" :src="urls[log.values.photo]" :alt="'Photo kept on '+label(log.log_date)" loading="lazy" decoding="async" @error="failed[log.values.photo]=true"/><div v-else class="photo-state"><span>{{failed[log.values.photo]?'This photo couldn’t load.':'Opening your photo…'}}</span><button v-if="failed[log.values.photo]" type="button" @click="loadPhotos">Retry photo</button></div></figure>
  </article></div>
 </section>
</template>
<style scoped>
.day-memories {
  margin: 28px auto 0;
  max-width: 840px;
  color: #47392d;
  text-align: left;
}
.day-memories h4 {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
  font: 600 26px/1.3 'Crimson Text',Georgia,serif;
}
.day-memories h4::after {
  content: '';
  flex: 1;
  border-top: 1px solid currentColor;
  opacity: .35;
}
.day-memory-list {
  display: grid;
  grid-template-columns: repeat(auto-fit,minmax(min(100%,280px),1fr));
  gap: 24px 18px;
  align-items: start;
}
.day-memory {
  position: relative;
  min-width: 0;
  padding: 20px 18px 16px;
  border: 1px solid #dbcfb6;
  border-radius: 3px;
  background: #fffcf2;
  box-shadow: 0 3px 6px #57412512;
}
.day-memory::before {
  content: '';
  position: absolute;
  top: -8px;
  right: 16px;
  width: 60px;
  height: 16px;
  transform: rotate(4deg);
  background: repeating-linear-gradient(115deg,#fff4 0 3px,transparent 3px 7px),color-mix(in srgb,var(--tracker-accent,#9b7750) 45%,#fff2cb);
  opacity: .82;
}
.day-memory time {display: block; font: 600 20px/1.3 'Crimson Text',Georgia,serif; color: #734531}
.day-memory p {
  margin-top: 8px;
  font: 15px/28px var(--font-sans);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: repeating-linear-gradient(transparent 0 27px,#93784c26 27px 28px);
}
.day-memory figure {margin: 14px 0 0; min-width: 0}
.day-memory img {display: block; width: 100%; max-height: 360px; object-fit: contain; background: #f5efe1}
.photo-state {display: grid; justify-items: start; gap: 8px; font: 14px/1.6 var(--font-sans)}
.photo-state button {min-height: 44px; padding: 8px 14px; border: 1px solid #a59681; border-radius: 8px; cursor: pointer}
</style>

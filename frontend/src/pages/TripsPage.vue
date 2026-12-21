<script setup lang="ts">
import {ref,computed,onMounted} from 'vue'
import {RouterLink} from 'vue-router'
import type {Trip} from '@/types'
import {allRecords,folderSummaries} from '@/services/planner.service'
import api from '@/services/api.service'
import AppSheet from '@/components/shared/AppSheet.vue'
import JournalPostcard from '@/components/journal/JournalPostcard.vue'
import SignInAgain from '@/components/shared/SignInAgain.vue'
import {isSignInRequired} from '@/services/request-errors'
import '@/styles/field-notes.css'
const trips=ref<Trip[]>([]),loading=ref(true),error=ref(''),search=ref(''),failed=ref<Record<string,boolean>>({})
const summaries=ref<Awaited<ReturnType<typeof folderSummaries>>>([]),menu=ref<Trip|null>(null),name=ref(''),busy=ref(false),sheetError=ref(''),deleting=ref(false)
const filter = ref<'all'|'dated'|'flexible'|'empty'|'archived'>('all')
const sort = ref<'recent'|'departure'|'name'>('recent')
const index = computed(() => new Map(summaries.value.map(row => [row.trip_id,row])))
function normalize(value:string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
}
function start(t:Trip) { return t.start_date || summary(t)?.first_date }
const visible = computed(() => {
  const terms = normalize(search.value).split(/\s+/)
  const results = trips.value.filter(t => {
    if (filter.value === 'archived' && t.status !== 'archived') return false
    if (filter.value === 'dated' && !start(t)) return false
    if (filter.value === 'flexible' && start(t)) return false
    if (filter.value === 'empty' && summary(t)?.place_count) return false
    const text = normalize([t.title, t.destination, t.description].join(' '))
    return terms.every(word => text.includes(word))
  })
  if (sort.value === 'name') return results.sort((a,b) => a.title.localeCompare(b.title, 'en', {numeric:true}))
  if (sort.value === 'departure') return results.sort((a,b) => (start(a)||'9999').localeCompare(start(b)||'9999'))
  return results.sort((a,b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
})
function clearFilters() { search.value=''; filter.value='all' }
const covers=['mayon','jeepney','banca','camera','postcard','halo-halo']
function illustration(t:Trip) {
  const key=Array.from(t.id).reduce((value,char)=>value+char.charCodeAt(0),0)
  return '/stickers-builtin/'+covers[key%covers.length]+'-01.svg'
}
const needsSignIn=ref(false)
async function load(){
 if(loading.value&&loadedOnce)return
 loadedOnce=true;loading.value=true;error.value='';needsSignIn.value=false
 try{const records=await allRecords<Trip>('trips');const counts=records.length?await folderSummaries():[];trips.value=records;summaries.value=counts}
 catch(e){needsSignIn.value=isSignInRequired(e);error.value='We couldn’t open your trips. Please try again.'}
 finally{loading.value=false}
}
let loadedOnce=false
onMounted(load)
function summary(t:Trip){return index.value.get(t.id)}
function dates(t:Trip){const first=start(t),last=t.start_date?t.end_date:summary(t)?.last_date;if(!first)return 'Flexible dates';const fmt=(s:string)=>new Date(s+'T12:00:00').toLocaleDateString('en',{month:'short',day:'numeric',year:'numeric'});return fmt(first)+(last&&last!==first?' – '+fmt(last):'')}
function options(t:Trip){menu.value=t;name.value=t.title;sheetError.value='';deleting.value=false}
async function rename(){if(!menu.value||!name.value.trim()||busy.value)return;busy.value=true;sheetError.value='';try{await api.put('/trips/'+menu.value.id,{title:name.value.trim()});menu.value.title=name.value.trim();menu.value=null}catch{sheetError.value='We couldn’t save your trip. Your details are still here.'}finally{busy.value=false}}
async function remove(){if(!menu.value||busy.value)return;busy.value=true;sheetError.value='';try{await api.delete('/trips/'+menu.value.id);trips.value=trips.value.filter(t=>t.id!==menu.value!.id);menu.value=null}catch{sheetError.value='We couldn’t delete this trip. Please retry.'}finally{busy.value=false}}
</script>

<template>
  <main class="field-notes trip-collection">
    <header class="collection-heading">
      <h1>Trips<img src="/stickers-builtin/ticket-01.svg" alt="" /></h1>
      <div class="trip-links">
        <RouterLink to="/trips/explore" class="explore">Explore places</RouterLink>
        <RouterLink v-if="trips.length" to="/trips/new" class="button primary">＋ New trip</RouterLink>
      </div>
    </header>

    <p v-if="loading" role="status" class="loading">Opening your collection…</p>
    <SignInAgain v-else-if="needsSignIn" @restored="load" />
    <p v-else-if="error" role="alert" class="notice">{{error}} <button @click="load">Retry</button></p>
    <section v-else-if="!trips.length" class="first-trip">
      <JournalPostcard/>
      <div>
        <h2>Your first journey starts here.</h2>
        <p>Create a trip, then add places and times as you go.</p>
        <RouterLink to="/trips/new" class="button primary">Create your first trip <span aria-hidden="true">→</span></RouterLink>
      </div>
    </section>
    <template v-else>
      <div class="trip-search" role="search" aria-label="Find trips">
        <label class="query">
          <span class="sr-only">Search trips</span>
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input v-model="search" type="search" placeholder="Name, destination or notes" />
        </label>
        <select v-model="filter" aria-label="Filter trips">
          <option value="all">All trips</option>
          <option value="dated">With dates</option>
          <option value="flexible">Flexible dates</option>
          <option value="empty">No places yet</option>
          <option value="archived">Archived</option>
        </select>
        <select v-model="sort" aria-label="Sort trips">
          <option value="recent">Last updated</option>
          <option value="departure">Earliest start</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>
      <div class="result-meta">
        <p role="status">{{visible.length}} {{visible.length === 1 ? 'trip' : 'trips'}}</p>
        <button v-if="visible.length && (filter!=='all'||search)" @click="clearFilters">Clear filters</button>
      </div>
      <div v-if="visible.length" class="trip-grid">
        <article v-for="trip in visible" :key="trip.id" class="trip-folder">
          <button class="folder-menu" aria-haspopup="dialog" :aria-label="'Options for '+trip.title" @click="options(trip)">•••</button>
          <RouterLink :to="'/trips/'+trip.id" class="folder-link">
            <div class="trip-cover">
              <img v-if="trip.cover_image_path&&!failed[trip.id]" class="photo" :src="trip.cover_image_path" alt="" loading="lazy" @error="failed[trip.id]=true"/>
              <template v-else>
                <svg class="route" viewBox="0 0 350 120" fill="none" aria-hidden="true">
                  <path d="M-10 110Q29 60 68 76T105 48C89 12 53 65 117 62S213 20 234 48s37 58 68 31 45-26 62-23" stroke="currentColor" stroke-width="2" stroke-dasharray="5 6" stroke-linecap="round"/>
                  <circle cx="68" cy="76" r="5" fill="currentColor"/><circle cx="302" cy="79" r="5" fill="currentColor"/>
                </svg>
                <img :src="illustration(trip)" class="stamp" alt="" loading="lazy"/>
              </template>
            </div>
            <div class="folder-body">
              <p class="date">{{dates(trip)}}<span v-if="trip.status==='archived'"> · Archived</span></p>
              <h2>{{trip.title}}</h2>
              <p v-if="trip.destination && trip.destination!==trip.title" class="destination">{{trip.destination}}</p>
              <div class="folder-footer">
                <span>{{summary(trip)?.place_count||0}} {{summary(trip)?.place_count===1?'place':'places'}}</span>
                <span>Open itinerary <span aria-hidden="true">→</span></span>
              </div>
            </div>
          </RouterLink>
        </article>
      </div>
      <section v-else class="empty">
        <h2>No matching trips</h2>
        <p>Try another name, destination or filter.</p>
        <button @click="clearFilters">{{filter==='all'?'Clear search':'Clear filters'}}</button>
      </section>
    </template>
 <AppSheet :model-value="!!menu" title="Your trip folder" @update:model-value="!busy&&(menu=null)"><form v-if="menu" class="form-grid" @submit.prevent="rename"><label>Trip name<input v-model="name" required maxlength="255" :disabled="busy" /></label><p v-if="sheetError" role="alert" class="notice">{{sheetError}}</p><button class="primary" :disabled="busy||!name.trim()">{{busy?'Saving…':sheetError&&!deleting?'Retry':'Save name'}}</button><RouterLink :to="{path:'/trips/'+menu.id,query:{cover:'1'}}" class="button">Change cover</RouterLink><button v-if="!deleting" type="button" @click="deleting=true" :disabled="busy">Delete trip</button><template v-else><p class="muted">Delete this trip folder? It will disappear from your collection. Linked memories and journals are kept.</p><button type="button" :disabled="busy" @click="remove">Confirm deletion</button></template></form></AppSheet>
</main>
</template>
<style scoped>
.trip-collection{
  --sea:light-dark(#215d56,#9dd9ce);
  --clay:light-dark(#934128,#ffb69c);
  --sheet:var(--vintage-card,light-dark(#fffdf7,#27251f));
  --edge:var(--vintage-line,light-dark(#d6c8b7,#514b42));
  --subtle:light-dark(#67574a,#d1c6b6);
  max-width:1180px;
  min-height:auto;
  padding:clamp(24px,4vw,48px) clamp(16px,4vw,40px) 72px;
}
.collection-heading,.collection-heading h1,.result-meta,.folder-footer{
  display:flex;align-items:center;justify-content:space-between;gap:12px
}
.collection-heading{margin-bottom:26px;flex-wrap:wrap}
.trip-links{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.explore{display:inline-flex;align-items:center;min-height:44px;color:light-dark(#245953,#b3ded3);font-size:14px;font-weight:600;text-decoration:underline;text-underline-offset:4px}
.collection-heading h1{font:600 clamp(38px,5vw,54px)/1.1 'Crimson Text',Georgia,serif;letter-spacing:-.035em;margin:0}
.collection-heading img{width:1.3em;transform:rotate(9deg);filter:drop-shadow(1px 2px 1px #35251820)}
.trip-collection .primary{background:#235f58;color:#fffcf4;border:1px solid #235f58;font-weight:600;white-space:nowrap}
.trip-collection .primary:hover{background:#194942}
.trip-collection :is(button,a,input,select):focus-visible{outline:2px solid var(--sea);outline-offset:3px}
.first-trip{
  border-block:1px solid var(--edge);display:flex;align-items:center;justify-content:center;
  gap:clamp(22px,5vw,80px);padding:clamp(40px,7vw,88px) 22px;
}
.first-trip .postcard{flex:none;width:min(36%,300px)}
.first-trip h2{max-width:16ch;font:600 clamp(32px,4vw,46px)/1.05 'Crimson Text',Georgia,serif;letter-spacing:-.03em}
.first-trip p{max-width:35ch;margin:14px 0 24px;font-size:16px;line-height:1.6;color:var(--subtle)}
.first-trip .primary span{font-size:18px}
.trip-search{display:grid;grid-template-columns:minmax(0,1fr) 172px 172px;gap:12px}
.trip-search .query{position:relative;min-width:0}
.trip-search .query input{padding-left:42px}
.trip-search :is(input[type=search],select){background:var(--sheet);border-color:var(--edge);color:inherit;min-height:46px}
.query svg{width:18px;height:18px;stroke:var(--sea);stroke-width:1.8;fill:none;position:absolute;left:15px;top:50%;transform:translateY(-50%);pointer-events:none}
.result-meta{height:54px;font-size:13px;color:var(--subtle)}
.result-meta button{color:var(--sea);text-decoration:underline;text-underline-offset:3px;border:0;background:none;padding-inline:2px}
.trip-grid{display:grid;gap:24px;grid-template-columns:repeat(auto-fill,minmax(min(100%,310px),1fr))}
.trip-folder{
  min-width:0;position:relative;background:var(--sheet);border-radius:10px;
  border:1px solid var(--edge);box-shadow:0 3px 0 -1px var(--sheet),0 3px 0 var(--edge);
}
.trip-folder:has(.folder-link:hover){border-color:var(--sea)}
.folder-link{display:flex;flex-direction:column;min-height:100%;overflow:hidden;border-radius:inherit}
.trip-folder .folder-menu{
  position:absolute;right:9px;top:9px;z-index:1;background:#fffcf4f5;color:#264d46;
  border:1px solid #503d282b;letter-spacing:2px;width:44px;border-radius:50%;padding:0
}
.trip-folder .folder-menu:hover{background:#f2e6cd}
.trip-cover{
  height:138px;position:relative;display:grid;place-items:center;
  background-color:#c8ded7;background-image:linear-gradient(#fff5 1px,transparent 1px),linear-gradient(90deg,#fff5 1px,transparent 1px);
  background-size:18px 18px;overflow:hidden;color-scheme:light
}
.trip-folder:nth-child(3n+2) .trip-cover{background-color:#f4d0ba}
.trip-folder:nth-child(3n) .trip-cover{background-color:#f0dfb6}
.trip-cover .route{position:absolute;inset:0;width:100%;height:100%;color:#6349359c}
.stamp{width:100px;height:100px;object-fit:contain;transform:rotate(-6deg);filter:drop-shadow(0 4px 2px #31231722)}
.photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.folder-body{display:flex;flex:1;flex-direction:column;padding:20px 20px 0;overflow-wrap:anywhere}
.date{color:var(--clay);font:600 12px/1.5 system-ui,sans-serif;letter-spacing:.025em}
.folder-body h2{font-size:29px;line-height:1.12;margin:7px 0 0}
.destination{font-size:14px;margin-top:8px;color:var(--subtle)}
.folder-footer{border-top:1px dashed var(--edge);margin-top:auto;padding-block:15px;color:var(--subtle);font-size:13px}
.folder-body > :nth-last-child(2){margin-bottom:22px}
.folder-footer>span:last-child{color:var(--sea);font-weight:600}
@media(prefers-reduced-motion:no-preference){
  .stamp{transition:transform .2s ease}
  .folder-link:hover .stamp{transform:rotate(2deg) scale(1.04)}
}
@media(max-width:720px){
  .trip-search{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .trip-search .query{grid-column:1/-1}
  .trip-search select{padding-inline:8px}
  .first-trip{flex-direction:column;text-align:center;padding-inline:8px}
  .first-trip .postcard{width:min(78%,230px)}
  .first-trip h2{margin-inline:auto}
}
</style>

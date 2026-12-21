<script setup lang="ts">
import {ref} from 'vue'
import TripLandscape from '@/components/trips/TripLandscape.vue'
import '@/styles/field-notes.css'
import {RouterLink,useRouter} from 'vue-router'
import ContentExplorer from '@/components/ContentExplorer.vue'
import DestinationPicker from '@/components/trips/DestinationPicker.vue'
import AppSheet from '@/components/shared/AppSheet.vue'
import {allRecords} from '@/services/planner.service'
import {discoveryHandoff,discoverySelection} from '@/composables/discoverySession'
import type {Trip} from '@/types'
import type {Place} from '@/types/discovery'
import type {SuggestedVisit} from '@/composables/discovery'
import {useEditingViewport} from '@/composables/useEditingViewport'
useEditingViewport()
const router=useRouter(),choose=ref(false),trips=ref<Trip[]>([]),loading=ref(false),error=ref(''),opening=ref(false)
async function loadTrips(){loading.value=true;error.value='';try{trips.value=await allRecords<Trip>('trips')}catch{error.value='Your trips couldn’t load. Retry to choose a folder.'}finally{loading.value=false}}
function add(place:Place,date:string){discoveryHandoff.value={place,date};choose.value=true;void loadTrips()}
function plan(visits:SuggestedVisit[]){discoveryHandoff.value={visits,date:''};choose.value=true;void loadTrips()}
async function go(path:string){if(opening.value)return;opening.value=true;try{await router.push(path)}finally{opening.value=false}}

</script>
<template><main class="field-notes exploration"><RouterLink class="back" to="/trips">← Back to Trips</RouterLink>
 <section class="explore-hero">
   <TripLandscape/>
   <div class="hero-copy">
    <h1>Explore the Philippines</h1>
    <p>Search for a destination or drop a pin to find nearby places. Pick a stop or a day plan to add to a trip.</p>
   </div>
 </section>
 <DestinationPicker :destination="discoverySelection?.name||''" :location="{destination_latitude:discoverySelection?.latitude,destination_longitude:discoverySelection?.longitude,destination_source:discoverySelection?'map':null}" @remember="discoverySelection=$event" @change="(name,pin)=>discoverySelection=pin.destination_latitude!=null&&pin.destination_longitude!=null?{name,latitude:pin.destination_latitude,longitude:pin.destination_longitude}:null" @recommend="add" @plan="plan" /><details class="saved-places"><summary><span><small>YOUR PERSONAL ATLAS</small><strong>Places woven into your memories</strong></span><span class="summary-arrow">＋</span></summary><div class="saved-map-content"><ContentExplorer mode="map" /></div></details><AppSheet :model-value="choose" title="Choose a trip folder" @update:model-value="choose=$event"><p>Review the place and choose its date and times inside your trip.</p><p v-if="loading" role="status">Opening your folders…</p><p v-if="error" role="alert">{{error}} <button @click="loadTrips">Retry</button></p><div class="trip-choices"><button v-for="trip in trips" :key="trip.id" :disabled="opening" @click="go('/trips/'+trip.id+'?discover=1')">{{trip.title}}</button><button class="primary" :disabled="opening" @click="go('/trips/new?from=discovery')">New trip</button></div></AppSheet></main></template>
<style scoped>
.exploration{max-width:890px;margin:auto;padding:12px 18px 64px}
.exploration .back,.hero-copy h1{color:light-dark(#205e5a,#a0ddd0)}
.explore-hero{margin:8px 0 22px}
.explore-hero :deep(svg){border-radius:12px}
.hero-copy h1{font-size:clamp(32px,5vw,48px);margin-top:22px}
.hero-copy p{line-height:1.6;color:light-dark(#655645,#d4c8b5);max-width:65ch}
.saved-places{margin-top:22px;border:1px solid #e5d9c8;background:#fcfaf5}.saved-places>summary{display:flex;align-items:center;justify-content:space-between;gap:15px;min-height:77px;padding:13px 18px;cursor:pointer;list-style:none}.saved-places>summary::-webkit-details-marker{display:none}.saved-places>summary>span:first-child{display:grid;gap:5px}.saved-places summary small{color:#947852;font-size:11px;letter-spacing:.16em}.saved-places summary strong{color:#74283c;font:20px Georgia,serif}.summary-arrow{color:#74283c;font-size:22px}.saved-places[open] .summary-arrow{transform:rotate(45deg)}.saved-map-content{padding:0 16px 16px}.trip-choices{display:grid;gap:10px;margin-top:18px}.trip-choices button{text-align:left;min-height:44px;font-size:16px}@media(max-width:650px){.exploration{padding:14px 12px 50px}.saved-map-content{padding:0 8px 8px}}
</style>
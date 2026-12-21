<script setup lang="ts">
import { mapStyle, addMapBranding, mapSetupMessage } from '@/services/map-style'
import {computed,ref,onMounted,onBeforeUnmount,watch} from 'vue'
import type {Trip,ItineraryItem} from '@/types'
import type * as MapLibre from 'maplibre-gl'
import {PH_BOUNDS,PH_NAVIGATION,inPhilippines} from '@/services/philippines'
import {validCoordinates} from '@/types/destination'
import {directions} from '@/composables/tripPlanner'
import 'maplibre-gl/dist/maplibre-gl.css'
const props=defineProps<{trip:Trip;items:ItineraryItem[]}>()
const emit=defineEmits<{editDestination:[];edit:[ItineraryItem]}>()
const container=ref<HTMLDivElement>(),error=ref(''),loading=ref(true),selected=ref('')
const points=computed(()=>[
 ...(validCoordinates(props.trip.destination_latitude,props.trip.destination_longitude)?[{id:'destination',name:props.trip.destination||'Trip destination',lat:props.trip.destination_latitude!,lng:props.trip.destination_longitude!}]:[]),
 ...props.items.filter(i=>validCoordinates(i.latitude??i.location?.latitude,i.longitude??i.location?.longitude)).map(i=>({id:i.id,name:i.title,lat:(i.latitude??i.location?.latitude)!,lng:(i.longitude??i.location?.longitude)!}))
])
const unmapped=computed(()=>props.items.filter(i=>!validCoordinates(i.latitude??i.location?.latitude,i.longitude??i.location?.longitude)))
let map:MapLibre.Map|undefined,lib:typeof MapLibre.default,markers:MapLibre.Marker[]=[],disposed=false,timeout:ReturnType<typeof setTimeout>
const activeItem=computed(()=>props.items.find(item=>item.id===selected.value))
function updatePins(){
  markers.forEach((marker,index)=>{
    const pin=marker.getElement()
    const active=points.value[index]?.id===selected.value
    pin.setAttribute('aria-pressed',String(active))
    pin.style.zIndex=active?'2':''
  })
}
function focus(id:string){
  const p=points.value.find(p=>p.id===id)
  if(!p)return
  selected.value=id
  updatePins()
  map?.flyTo({center:[p.lng,p.lat],zoom:Math.max(12,map.getZoom()),duration:window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:500})
}
function overview(){
  selected.value=''
  updatePins()
  if(!map)return
  if(!points.value.length)map.fitBounds(PH_BOUNDS,{padding:24,duration:0})
  else if(points.value.length===1){
    const p=points.value[0]
    map.jumpTo({center:[p.lng,p.lat],zoom:10})
  }else{
    const bounds=new lib.LngLatBounds()
    points.value.forEach(p=>bounds.extend([p.lng,p.lat]))
    map.fitBounds(bounds,{padding:56,maxZoom:13,duration:0})
  }
}
function draw(){
  if(!map)return
  markers.forEach(marker=>marker.remove())
  markers=[]
  for(const [index,p] of points.value.entries()){
    const button=document.createElement('button')
    button.type='button'
    button.className='trip-map-pin'
    button.textContent=String(index+1)
    button.setAttribute('aria-label','Show '+p.name)
    button.addEventListener('click',()=>focus(p.id))
    markers.push(new lib.Marker({element:button}).setLngLat([p.lng,p.lat]).addTo(map))
  }
  overview()
}
onMounted(async()=>{try{lib=(await import('maplibre-gl')).default;const style=await mapStyle();if(disposed)return;map=new lib.Map({container:container.value!,center:[122,12],zoom:4,maxBounds:points.value.every(p=>inPhilippines(p.lat,p.lng))?PH_NAVIGATION:undefined,style});addMapBranding(map);map.addControl(new lib.NavigationControl({showCompass:false}));map.on('load',()=>{loading.value=false;clearTimeout(timeout)});map.on('error',()=>{loading.value=false;error.value='Map tiles are unavailable. Your saved places are listed below.'});timeout=setTimeout(()=>{loading.value=false;error.value='The map is taking longer than expected. Your saved places remain available.'},12000);draw()}catch(cause){loading.value=false;error.value=mapSetupMessage(cause,'The map cannot display in this browser. Your saved places remain available.')}})
watch(points,draw)
onBeforeUnmount(()=>{disposed=true;clearTimeout(timeout);markers.forEach(m=>m.remove());map?.remove()})
</script>
<template>
  <section class="trip-map-view" aria-label="Saved places">
    <header>
      <div>
        <h2>Saved places</h2>
        <p class="map-help">{{points.length}} {{points.length===1?'pin':'pins'}} &middot; {{unmapped.length}} without coordinates</p>
      </div>
      <button v-if="points.length" type="button" @click="overview">Show all pins</button>
    </header>
    <div class="atlas">
      <div>
        <div ref="container" class="trip-map-canvas" aria-label="Saved itinerary places map" />
        <p v-if="loading" role="status" class="map-help">Opening the map&hellip;</p>
        <p v-if="error" role="status" class="map-help">{{error}}</p>
        <p v-if="!points.length" class="map-help">No saved pins yet. The Philippines view is not your current location.</p>
        <div v-if="activeItem" class="selection">
          <strong aria-live="polite">{{activeItem.title}}</strong>
          <button type="button" @click="emit('edit',activeItem)">Edit stop</button>
          <a v-if="directions(activeItem)" :href="directions(activeItem)!" target="_blank" rel="noopener noreferrer">Directions &#8599;</a>
        </div>
      </div>
      <div class="index">
        <div class="map-place-list">
          <button v-for="(p,index) in points" :key="p.id" type="button" :aria-label="'Place '+(index+1)+' '+p.name" :aria-pressed="selected===p.id" @click="focus(p.id)">
            <span>{{index+1}}</span>
            <strong>{{p.name}}</strong>
            <small>{{p.id==='destination'?'Destination':'Itinerary stop'}}</small>
          </button>
        </div>
        <button type="button" class="pin-action" @click="emit('editDestination')">{{points.some(p=>p.id==='destination')?'Edit destination pin':'Choose a destination pin'}}</button>
      </div>
    </div>
    <div v-if="unmapped.length" class="unmapped">
      <h3>Places without pins</h3>
      <p class="map-help">Edit a stop to add its map location.</p>
      <div v-for="item in unmapped" :key="item.id" class="selection">
        <strong>{{item.title}}<small>{{item.location_name}}</small></strong>
        <button type="button" :aria-label="'Edit stop '+item.title" @click="emit('edit',item)">Edit stop</button>
        <a v-if="directions(item)" :href="directions(item)!" target="_blank" rel="noopener noreferrer">View place &#8599;</a>
      </div>
    </div>
  </section>
</template>
<style scoped>
.trip-map-view{--teal:light-dark(#245e58,#a4dacf);--rust:light-dark(#914029,#ffbb97);--rule:#95795055;overflow-wrap:anywhere}
header,.selection{display:flex;align-items:center;flex-wrap:wrap;gap:8px 14px;justify-content:space-between}
header{margin:18px 0 12px}
h2,h3{font:600 28px/1.15 'Crimson Text',Georgia,serif}
h3{font-size:23px}
.map-help,small{color:light-dark(#6a5748,#dfd3bd);font-size:13px;line-height:1.45;margin:5px 0}
button,a{min-height:44px;display:inline-flex;align-items:center;justify-content:center;font-size:14px;color:var(--teal);cursor:pointer}
button{padding:8px 14px;border:1px solid var(--rule);border-radius:8px;background:var(--vintage-card,#fdfaf5)}
button:hover{background:#a27c4920}
:is(button,a):focus-visible{outline:2px solid var(--rust);outline-offset:-3px}
.atlas{display:grid;gap:16px;grid-template-columns:minmax(0,1fr) minmax(240px,30%);align-items:start}
.atlas>*{min-width:0}
.trip-map-canvas{height:clamp(268px,44dvh,490px);background:#e5e9df;border:1px solid var(--rule);border-radius:10px;touch-action:none;overflow:hidden}
.trip-map-canvas :deep(.maplibregl-ctrl-group button){width:44px;height:44px}
.trip-map-canvas :deep(.trip-map-pin){width:44px;height:44px;padding:0;border-radius:50%;border:3px solid #fffaf0;color:#fffaf0;background:#245e58;font-size:18px;box-shadow:0 2px 7px #49352133;cursor:pointer}
.trip-map-canvas :deep(.trip-map-pin[aria-pressed=true]){background:#994831;outline:2px solid #994831}
.index{display:grid;gap:10px;min-width:0}
.map-place-list{display:grid;max-height:clamp(210px,calc(44dvh - 54px),436px);overflow-y:auto;scrollbar-width:thin;gap:6px}
.map-place-list:empty{display:none}
.map-place-list button{display:grid;grid-template-columns:auto minmax(0,1fr);text-align:left;gap:0 12px;padding:10px;justify-items:start}
.map-place-list span{grid-row:span 2;background:#245e58;color:#fffaf0;border-radius:50%;width:30px;height:30px;display:grid;place-items:center}
.map-place-list [aria-pressed=true]{border-color:var(--rust);background:#c6724820}
.map-place-list [aria-pressed=true] span{background:#994831}
.map-place-list small{margin:2px 0 0}
.pin-action{background:#245e58;color:#fffaf0}
.pin-action:hover{background:#19453f}
.pin-action:focus-visible{outline-color:#fffaf0}
.selection{padding:10px 0;border-bottom:1px dashed var(--rule)}
.selection strong{flex:1 1 130px;min-width:0}
.selection small{display:block;font-weight:400}
.selection a{color:var(--rust);text-decoration:underline;text-underline-offset:3px}
.unmapped{margin-top:24px}
@media(max-width:800px){.atlas{grid-template-columns:minmax(0,1fr)}.map-place-list{grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr))}.selection{justify-content:start}}
</style>

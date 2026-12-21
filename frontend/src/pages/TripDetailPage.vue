<script setup lang="ts">
import {ref,computed,onMounted,onBeforeUnmount,nextTick} from 'vue'
import {useRoute,RouterLink,onBeforeRouteLeave} from 'vue-router'
import api from '@/services/api.service'
import {loadPlan,moveActivity,allRecords,nameDay,savePlace,reorderPlaces} from '@/services/planner.service'
import {tripGroup,dayLabel,localClock,dateError,orderedActivities,activityTimeError,plannerError} from '@/composables/tripPlanner'
import {useEditingViewport} from '@/composables/useEditingViewport'
import type {Trip,TripDay,ItineraryItem,PreparationItem,Memory,JournalEntry,Media} from '@/types'
import AppSheet from '@/components/shared/AppSheet.vue'
import {destinationFields} from '@/types/destination'
import TripBasicsForm,{type TripDraft} from '@/components/trips/TripBasicsForm.vue'
import FolderItinerary from '@/components/trips/FolderItinerary.vue'
import TripDayTemplate from '@/components/trips/TripDayTemplate.vue'
import type { DraftStop } from '@/composables/itineraryDays'
import DestinationPicker from '@/components/trips/DestinationPicker.vue'
import type {DestinationFields} from '@/types/destination'
import TripMap from '@/components/trips/TripMap.vue'
import TripBudget from '@/components/trips/TripBudget.vue'
import type {Place} from '@/types/discovery'
import {placeDraft,scheduleAdvice,type SuggestedVisit} from '@/composables/discovery'
import {discoveryHandoff} from '@/composables/discoverySession'
import '@/styles/field-notes.css'
const route=useRoute(),id=String(route.params.id)
useEditingViewport()
const trip=ref<Trip|null>(null),days=ref<TripDay[]>([]),items=ref<ItineraryItem[]>([]),activeDay=ref(''),tab=ref('itinerary')
const exploreName=ref(''),explorePin=ref<DestinationFields>({}),recommendation=ref<Place|null>(null),reviewPlan=ref<SuggestedVisit[]|null>(null),planError=ref('')
const fitAdvice=computed(()=>recommendation.value?scheduleAdvice({...activityDraft.value,id:activityId.value},activityDate.value,items.value,days.value,'balanced',recommendation.value):[])
function openRecommended(place:Place,date=''){
 if(activityDirty.value&&!confirm('Replace the unsaved place draft with this recommendation?'))return
 openPlace(date);recommendation.value=place;Object.assign(activityDraft.value,placeDraft(place));activityBaseline.value=JSON.stringify(activityDraft.value)
}
const completedSuggestions=new Map<string,string>()
async function saveSuggestions(visits:SuggestedVisit[]){
 if(busy.value)throw new Error('A save is already in progress')
 for(const v of visits){const invalid=activityTimeError({scheduled_time:v.start,end_time:v.end,end_day_offset:v.nextDay?1:0});if(invalid)throw new Error(invalid)}
 busy.value=true
 try{for(const v of visits){const fingerprint=JSON.stringify(v);if(completedSuggestions.get(v.id)===fingerprint)continue;const result=await savePlace(id,v.id,v.date,{...placeDraft(v.place),scheduled_time:v.start,end_time:v.end,end_day_offset:v.nextDay?1:0,description:v.notes});items.value=[...items.value.filter(i=>i.id!==result.item.id),result.item];days.value=[...days.value.filter(d=>d.id!==result.day.id),result.day];completedSuggestions.set(v.id,fingerprint)}message.value='Selected stops saved.'}finally{busy.value=false}
}
async function confirmReview(){if(busy.value||!reviewPlan.value)return;planError.value='';try{await saveSuggestions(reviewPlan.value.filter(v=>v.selected));reviewPlan.value=null}catch(e){planError.value=(e as Error).message.includes('time')?(e as Error).message:'Couldn’t save all selected stops. Your choices are kept; retry safely.'}}
const planView=ref<'timeline'|'overview'>('timeline'),namingDay=ref<TripDay|null>(null),dayTitle=ref(''),dayTitleBaseline=ref('')
const loading=ref(true),busy=ref(false),error=ref(''),message=ref(''),now=ref(new Date())
const memories=ref<Memory[]>([]),journals=ref<JournalEntry[]>([]),linksError=ref('')
const prep=ref<PreparationItem[]>([]),prepBaseline=ref('[]'),prepTitle=ref(''),prepCategory=ref<PreparationItem['category']>('packing')
const prepDirty=computed(()=>JSON.stringify(prep.value)!==prepBaseline.value)
const categories=[{id:'packing',label:'Packing'},{id:'reservations',label:'Reservations'},{id:'documents',label:'Tickets & documents'},{id:'reminders',label:'Personal reminders'}] as const
const activityDate=ref(''),activityDateBaseline=ref('')
const activityOpen=ref(false),activityDraft=ref<Partial<ItineraryItem>>({}),activityId=ref(''),activityDay=ref(''),activityBaseline=ref(''),sheetError=ref('')
const activityDirty=computed(()=>activityOpen.value&&(JSON.stringify(activityDraft.value)!==activityBaseline.value||activityDate.value!==activityDateBaseline.value))
const detailsOpen=ref(false),details=ref<TripDraft>({title:'',destination:'',start:'',end:'',undecided:true,description:'',timezone:'',status:'planning'}),detailsBaseline=ref('')
const detailsDirty=computed(()=>detailsOpen.value&&JSON.stringify(details.value)!==detailsBaseline.value)
const duplicateDraft=ref('')
const planningIdea=ref<ItineraryItem|null>(null),ideaTarget=ref('')
const menuItem=ref<ItineraryItem|null>(null),moveTarget=ref(''),deleteConfirm=ref(false),linkOpen=ref(false),linkKind=ref('memories'),linkId=ref(''),linkOptions=ref<(Memory|JournalEntry)[]>([]),linkBusy=ref(false)
const photoOpen=ref(false),photoDrafts=ref<{id:string;file:File;url:string}[]>([]),photoBusy=ref(false),photoError=ref('')
const normalDays=computed(()=>days.value.filter(d=>!d.is_ideas).sort((a,b)=>a.day_number-b.day_number)),ideasDay=computed(()=>days.value.find(d=>d.is_ideas))
const clock=computed(()=>localClock(trip.value?.timezone,now.value)),todayDay=computed(()=>normalDays.value.find(d=>d.date===clock.value.date))
const currentDay=computed(()=>tab.value==='ideas'?ideasDay.value:tab.value==='today'?todayDay.value:normalDays.value.find(d=>d.id===activeDay.value))
const workspaceTabs = [
 { id:'itinerary', label:'Itinerary', path:'M4 5h2v2H4zM4 11h2v2H4zM4 17h2v2H4zM10 6h10M10 12h10M10 18h10' },
 { id:'map', label:'Map', path:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16' },
 { id:'prepare', label:'Prepare', path:'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 14l3 3 5-6' },
 { id:'budget', label:'Budget', path:'M20 9V7H5a2 2 0 0 1 0-4h13v4M3 5v13a2 2 0 0 0 2 2h15v-4m1-5h-5a2 2 0 0 0 0 5h5z' },
 { id:'keepsakes', label:'Keepsakes', path:'M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M16 8h.1' },
]
const travelStatus = computed(() => {
 const group = trip.value && tripGroup(trip.value, now.value)
 return group === 'Drafts' ? 'Planning' : group === 'Past trips' ? 'Past trip' : group
})
const dateRange = computed(() => {
 const start = trip.value?.start_date, end = trip.value?.end_date
 if (!start) return 'Set dates'
 const format = (date:string, year=true) => new Date(date + 'T12:00:00').toLocaleDateString('en-GB', {
   day:'numeric', month:'short', year:year?'numeric':undefined
 })
 if (!end || start === end) return format(start)
 return format(start, start.slice(0,4)!==end.slice(0,4)) + ' – ' + format(end)
})
const showRemaining = ref(false)
const prepared = computed(() => prep.value.filter(p => p.done).length)
const prepGroups = computed(() => categories.map(category => ({
 ...category, rows: prep.value.filter(row => row.category === category.id && (!showRemaining.value || !row.done))
})).filter(category => category.rows.length))
const templateDate = ref<string | null>(null)
const templateDirty = ref(false)
const allDirty=computed(()=>busy.value||photoBusy.value||prepDirty.value||activityDirty.value||detailsDirty.value||templateDirty.value||photoDrafts.value.length>0||!!namingDay.value&&dayTitle.value!==dayTitleBaseline.value)
let timer:ReturnType<typeof setInterval>|undefined
onMounted(async()=>{await refresh();if(trip.value){if(route.query.edit)openDetails();if(route.query.cover)photoOpen.value=true;if(route.query.discover&&discoveryHandoff.value){const pending=discoveryHandoff.value;discoveryHandoff.value=null;if(pending.place)openRecommended(pending.place,pending.date);if(pending.visits)reviewPlan.value=pending.visits}}timer=setInterval(()=>now.value=new Date(),30000)})
onBeforeUnmount(()=>{clearInterval(timer);photoDrafts.value.forEach(p=>URL.revokeObjectURL(p.url))})
async function refresh(){try{const plan=await loadPlan(id);trip.value=plan.trip;days.value=plan.days;items.value=plan.items;if(!normalDays.value.some(d=>d.id===activeDay.value))activeDay.value=normalDays.value[0]?.id||'';if(!prepDirty.value){prep.value=structuredClone(plan.trip.preparation||[]);prepBaseline.value=JSON.stringify(prep.value)}error.value='';await loadLinks()}catch(e){console.warn('[trip planner]',e);error.value='We couldn’t open this trip. Please retry.'}finally{loading.value=false}}
async function loadLinks(){try{[memories.value,journals.value]=await Promise.all([allRecords<Memory>('memories',{trip_id:id}),allRecords<JournalEntry>('journal',{trip_id:id})]);linksError.value=''}catch{linksError.value='Linked keepsakes couldn’t load. Try again.'}}
async function run(action:()=>Promise<void>,success='Changes saved'){if(busy.value)return;busy.value=true;error.value='';try{await action();message.value=success}catch(e){console.warn('[trip change]',e);error.value='That change couldn’t be saved. Your plan is still here; please retry.'}finally{busy.value=false}}
let activityScroll=0
function openTemplate() {
  if (busy.value) return
  const used = new Set(items.value.map(item => item.trip_day_id))
  const dates = normalDays.value.filter(day => day.date)
  templateDate.value = dates.find(day => !used.has(day.id))?.date || dates[0]?.date || ''
  error.value = ''
}
async function saveTemplateStop(date: string, row: DraftStop) {
  const result = await savePlace(id, row.id, date, {
    title: row.title.trim(), item_type: row.item_type, status: 'planned',
    scheduled_time: row.scheduled_time || null, end_time: row.end_time || null, end_day_offset: 0,
  })
  days.value = [...days.value.filter(day => day.id !== result.day.id), result.day]
  items.value = [...items.value.filter(item => item.id !== result.item.id), result.item]
}
function closeTemplate(saved: number) {
  templateDate.value = null
  templateDirty.value = false
  if (saved) message.value = saved + (saved === 1 ? ' stop added' : ' stops added')
}
async function toggleCompleted(item: ItineraryItem) {
  if (item.status !== 'planned' && item.status !== 'visited') return
  const status = item.status === 'visited' ? 'planned' : 'visited'
  await run(async () => {
    // Patch just the status to preserve legacy pins, unscheduled days and the user's ordering.
    await api.patch('/trips/' + id + '/days/' + item.trip_day_id + '/itinerary/' + item.id, { status })
    item.status = status
  }, status === 'visited' ? 'Stop completed' : 'Stop marked as planned')
}
function restoreActivityScroll(){void nextTick(()=>requestAnimationFrame(()=>window.scrollTo({top:activityScroll,behavior:'instant'})))}
function openPlace(date=''){openActivity();activityDate.value=date;activityDateBaseline.value=date}
function editStop(item: ItineraryItem, field?: 'date' | 'time') {
  openActivity(item)
  if (field) void nextTick(() => requestAnimationFrame(() => {
    if (activityOpen.value) document.querySelector<HTMLInputElement>('#place-form input[type=' + field + ']')?.focus()
  }))
}
function updatePlace(name:string,pin:DestinationFields){Object.assign(activityDraft.value,{place_provider:null,provider_place_id:null,location_name:name,latitude:pin.destination_latitude,longitude:pin.destination_longitude,location_source:pin.destination_source,location_id:null,location:null})}
function openActivity(item?:ItineraryItem,targetDay?:string){recommendation.value=null;activityScroll=window.scrollY;activityId.value=item?.id||crypto.randomUUID();activityDay.value=item?.trip_day_id||targetDay||currentDay.value?.id||'';activityDraft.value=item?{...item,end_time:item.end_time||'',end_day_offset:item.end_day_offset||0,item_type:item.item_type||item.category||'activity'}:{end_time:'',end_day_offset:0,item_type:'activity',title:'',description:'',scheduled_time:'',duration_minutes:null,location_name:'',time_label:'',booking_reference:'',status:'planned'};activityDate.value=days.value.find(d=>d.id===activityDay.value)?.date||'';activityDateBaseline.value=activityDate.value;activityBaseline.value=JSON.stringify(activityDraft.value);sheetError.value='';activityOpen.value=true}
function closeActivity(value:boolean){if(busy.value)return;if(!value&&activityDirty.value&&!confirm('Discard these activity changes?'))return;activityOpen.value=value;if(!value)restoreActivityScroll()}
async function submitActivity(another=false){if(busy.value)return;const d=activityDraft.value;if(!d.title?.trim()){sheetError.value='Give this place a name.';return}sheetError.value=activityTimeError(d);if(sheetError.value)return
 busy.value=true;sheetError.value='';try{const result=await savePlace(id,activityId.value,activityDate.value,d);items.value=[...items.value.filter(i=>i.id!==result.item.id),result.item];days.value=[...days.value.filter(day=>day.id!==result.day.id),result.day];activityBaseline.value=JSON.stringify(d);activityDateBaseline.value=activityDate.value;message.value='Saved';if(another){const date=activityDate.value;openPlace(date);await nextTick();document.querySelector<HTMLInputElement>('#place-title')?.focus()}else{activityOpen.value=false;restoreActivityScroll()}}catch(e){sheetError.value=plannerError(e)}finally{busy.value=false}}
async function scheduleIdea(){const idea=planningIdea.value,target=ideaTarget.value;if(!idea||!target)return;await run(async()=>{await moveActivity(idea.id,target);idea.trip_day_id=target;idea.sort_order=Math.max(-1,...items.value.filter(i=>i.trip_day_id===target&&i.id!==idea.id).map(i=>i.sort_order))+1;planningIdea.value=null;activeDay.value=target;tab.value='itinerary';planView.value='timeline';await loadLinks()},'Idea added to your itinerary')}
function openMenu(item:ItineraryItem){duplicateDraft.value=crypto.randomUUID();menuItem.value=item;moveTarget.value=item.trip_day_id;deleteConfirm.value=false;error.value=''}
async function reorderFlexible(dayId:string,fromId:string,toId:string){
 const dateFor=(key:string)=>{const day=days.value.find(d=>d.id===key);return day?.is_ideas?null:day?.date||null},date=dateFor(dayId)
 const flex=orderedActivities(items.value.filter(i=>dateFor(i.trip_day_id)===date&&!i.scheduled_time)),from=flex.findIndex(i=>i.id===fromId),to=flex.findIndex(i=>i.id===toId)
 if(from<0||to<0||from===to)return;flex.splice(to,0,...flex.splice(from,1));const order=flex.map(i=>i.id)
 await run(async()=>{await reorderPlaces(id,date,order);order.forEach((key,index)=>{items.value.find(i=>i.id===key)!.sort_order=index+1})},'Flexible activity order saved')
}
function closeDayName(value:boolean){if(busy.value)return;if(!value&&dayTitle.value!==dayTitleBaseline.value&&!confirm('Discard this day title?'))return;if(!value)namingDay.value=null}
async function saveDayName(){if(!namingDay.value||busy.value)return;busy.value=true;try{const saved=await nameDay(id,namingDay.value.id,dayTitle.value);days.value=days.value.map(d=>d.id===saved.id?saved:d);namingDay.value=null;message.value='Day title saved'}catch(e){sheetError.value=plannerError(e)}finally{busy.value=false}}
async function duplicate(){if(!menuItem.value)return;const source=menuItem.value;const copyId=duplicateDraft.value;await run(async()=>{const result=await savePlace(id,copyId,days.value.find(d=>d.id===source.trip_day_id)?.date||'',{...source,title:source.title.slice(0,245)+' (copy)',status:'planned'});items.value=[...items.value.filter(i=>i.id!==result.item.id),result.item];menuItem.value=null},'Activity duplicated')}
async function move(){if(!menuItem.value)return;const source=menuItem.value,target=moveTarget.value;await run(async()=>{await moveActivity(source.id,target);const max=Math.max(-1,...items.value.filter(i=>i.trip_day_id===target).map(i=>i.sort_order));source.trip_day_id=target;source.sort_order=max+1;menuItem.value=null;await loadLinks()},'Activity moved')}
async function remove(){if(!menuItem.value)return;const source=menuItem.value;await run(async()=>{await api.delete('/trips/'+id+'/days/'+source.trip_day_id+'/itinerary/'+source.id);items.value=items.value.filter(i=>i.id!==source.id);menuItem.value=null},'Activity removed')}
function openDetails(){const t=trip.value!;details.value={title:t.title,destination:t.destination||'',...destinationFields(t),start:t.start_date||'',end:t.end_date||'',undecided:!t.start_date,description:t.description||'',timezone:t.timezone||'',status:t.status};detailsBaseline.value=JSON.stringify(details.value);sheetError.value='';detailsOpen.value=true}
function closeDetails(value:boolean){if(busy.value)return;if(!value&&detailsDirty.value&&!confirm('Discard these trip details?'))return;detailsOpen.value=value}
async function saveDetails(){const d=details.value;sheetError.value=dateError(d.start,d.end,d.undecided);if(!d.title.trim())sheetError.value='Give your trip a name.';try{if(d.timezone)new Intl.DateTimeFormat('en',{timeZone:d.timezone})}catch{sheetError.value='Use a timezone such as Asia/Manila.'}if(sheetError.value||busy.value)return;busy.value=true;try{await api.put('/trips/'+id,{title:d.title,destination:d.destination||null,...destinationFields(d),description:d.description||null,start_date:d.undecided?null:d.start,end_date:d.undecided?null:d.end||d.start,timezone:d.timezone||null,status:d.status});detailsBaseline.value=JSON.stringify(d);detailsOpen.value=false;await refresh();message.value='Trip details saved; every activity has been kept.'}catch(e){sheetError.value='Details couldn’t be saved. Please retry.'}finally{busy.value=false}}
function addPrep(){if(!prepTitle.value.trim()||prep.value.length>=200)return;prep.value.push({id:crypto.randomUUID(),title:prepTitle.value.trim().slice(0,300),category:prepCategory.value,done:false});prepTitle.value=''}
function starterPrep(){showRemaining.value=false;for(const [category,title] of [['packing','Pack the essentials'],['reservations','Confirm accommodation'],['documents','Keep tickets and ID handy'],['reminders','Check the weather']] as const)prep.value.push({id:crypto.randomUUID(),title,category,done:false})}
async function savePrep(){await run(async()=>{await api.put('/trips/'+id,{preparation:prep.value});prepBaseline.value=JSON.stringify(prep.value)},'Preparation saved')}
async function openLinks(){linkOpen.value=true;linkId.value='';linkBusy.value=true;sheetError.value='';try{linkOptions.value=await allRecords<Memory|JournalEntry>(linkKind.value)}catch{sheetError.value='Your records couldn’t load. Try choosing the type again.'}finally{linkBusy.value=false}}
async function attach(){if(!menuItem.value||!linkId.value||busy.value)return;busy.value=true;try{await api.patch('/'+linkKind.value+'/'+linkId.value,{trip_id:id,itinerary_item_id:menuItem.value.id,...(linkKind.value==='journal'?{trip_day_id:menuItem.value.trip_day_id}:{})});linkOpen.value=false;menuItem.value=null;await loadLinks();message.value='Keepsake linked'}catch{sheetError.value='This link couldn’t be saved. Please retry.'}finally{busy.value=false}}
function activityQuery(item:ItineraryItem){return {trip_id:id,trip_day_id:item.trip_day_id,itinerary_item_id:item.id}}
function niceDate(date:string|null){return date?new Date(date+'T12:00:00').toLocaleDateString('en',{weekday:'short',month:'short',day:'numeric'}):'Dates undecided'}
function choosePhotos(event:Event){const input=event.target as HTMLInputElement;photoError.value='';for(const file of Array.from(input.files||[])){if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||file.size>10485760){photoError.value='Choose a JPG, PNG, WebP or GIF under 10 MB.';continue}photoDrafts.value.push({id:crypto.randomUUID(),file,url:URL.createObjectURL(file)})}input.value=''}
async function uploadPhotos(){if(photoBusy.value)return;photoBusy.value=true;photoError.value='';try{while(photoDrafts.value.length){const p=photoDrafts.value[0],body=new FormData();body.append('file',p.file);body.append('upload_id',p.id);await api.post('/trips/'+id+'/media',body);photoDrafts.value.shift();URL.revokeObjectURL(p.url)}trip.value=(await api.get<{data:Trip}>('/trips/'+id)).data.data;message.value='Trip photos saved'}catch{photoError.value='A photo couldn’t upload. Its preview is kept; retry Upload photos.'}finally{photoBusy.value=false}}
async function cover(photo:Media){await run(async()=>{await api.patch('/trips/'+id+'/media/'+photo.id+'/set-cover');trip.value=(await api.get<{data:Trip}>('/trips/'+id)).data.data},'Cover updated')}
async function removePhoto(photo:Media){if(!confirm('Delete this stored trip photo?'))return;await run(async()=>{await api.delete('/trips/'+id+'/media/'+photo.id);trip.value!.media=trip.value!.media?.filter(m=>m.id!==photo.id)},'Photo removed')}
function preventUnload(e:BeforeUnloadEvent){if(allDirty.value){e.preventDefault();e.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',preventUnload));onBeforeUnmount(()=>window.removeEventListener('beforeunload',preventUnload));onBeforeRouteLeave(()=>!allDirty.value||confirm('Leave with unsaved trip changes?'))
</script>

<template><main class="field-notes planner">
 <div class="topline"><RouterLink to="/trips" class="back">← Back to Trips</RouterLink><span class="status-note" role="status">{{loading?'Opening…':busy||photoBusy?'Saving…':error||sheetError?'Not saved':allDirty?'Unsaved changes':trip?message||'Saved':''}}</span></div>
 <div v-if="loading" class="loading">Opening your itinerary…</div>
 <p v-if="error&&!menuItem" role="alert" class="notice">{{error}} <button v-if="!trip" @click="loading=true;refresh()">Retry</button></p>
 <template v-if="trip">
   <header class="folder-heading">
     <button class="cover-snapshot" :class="{illustrated:!trip.cover_image_path}" aria-label="Change cover" title="Change cover" @click="photoOpen=true">
       <img class="folder-cover" v-if="trip.cover_image_path" :src="trip.cover_image_path" alt="Trip cover" />
       <img v-else src="/stickers-builtin/mayon-01.svg" alt="" />
       <span aria-hidden="true">+</span>
     </button>
     <div class="folder-copy">
       <p class="eyebrow">{{travelStatus}}<span v-if="trip.destination">{{trip.destination}}</span></p>
       <h1><button @click="openDetails" aria-label="Edit trip name">{{trip.title}}</button></h1>
       <div class="facts">
         <button @click="openDetails">
           <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v16H4zM8 3v4m8-4v4M4 10h16"/></svg>
           {{dateRange}}
         </button>
         <span v-if="items.length">{{items.length}} {{items.length===1?'place':'places'}}</span>
         <span v-if="trip.timezone" :title="trip.timezone">{{clock.time}} · {{trip.timezone.split('/').pop()?.replace(/_/g,' ')}}</span>
       </div>
     </div>
     <div class="trip-actions">
       <button @click="openDetails" :disabled="busy">Edit trip details</button>
       <button class="primary" :disabled="busy" @click="openPlace(tab==='map' ? currentDay?.date || '' : '')">＋ Add place</button>
     </div>
     <details v-if="trip.description" class="trip-notes"><summary>Trip notes</summary><p>{{trip.description}}</p></details>
   </header>
   <nav class="planner-tabs" aria-label="Trip workspace">
     <button v-for="t in workspaceTabs" :key="t.id" :aria-pressed="tab===t.id" @click="tab=t.id">
       <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="t.path"/></svg>
       {{t.label}}
       <span v-if="t.id==='prepare'&&prepDirty" class="unsaved-dot" aria-label="unsaved"></span>
     </button>
   </nav>
 <div class="planner-columns"><div class="main-plan">
 <FolderItinerary v-if="tab==='itinerary'" :trip-id="id" :days="days" :items="items" :busy="busy"
   @add="openPlace" @edit="editStop" @options="openMenu" @reorder="reorderFlexible"
   @template="openTemplate" @toggle="toggleCompleted" />
 <TripDayTemplate v-if="templateDate !== null" :initial-date="templateDate" :days="days" :items="items"
   :save-stop="saveTemplateStop" @busy="busy=$event" @dirty="templateDirty=$event" @close="closeTemplate" />
 <section v-show="tab==='map'" class="discovery-entry"><label>Planning day<select v-model="activeDay"><option value="">Unscheduled</option><option v-for="d in normalDays" :key="d.id" :value="d.id">{{d.date||'Unscheduled'}} · {{d.title||dayLabel(d)}}</option></select></label><DestinationPicker field-label="Explore the Philippines" :destination="exploreName" :location="explorePin" :items="items" :days="days" :date="currentDay?.date||''" :timezone="trip?.timezone||'Asia/Manila'" :save-plan="saveSuggestions" @change="(name,pin)=>{exploreName=name;explorePin=pin}" @recommend="openRecommended" /></section><TripMap v-if="tab==='map'" :trip="trip" :items="items" @edit-destination="openDetails" @edit="openActivity($event)" />
 <section v-if="tab==='prepare'" class="prepare-area"><div class="section-heading"><div><p class="eyebrow">Before you go</p><h2>Trip checklist</h2></div><button class="primary" :disabled="busy||!prepDirty" @click="savePrep">Save preparation</button></div><progress class="prep-progress" :value="prepared" :max="prep.length||1" aria-label="Preparation complete" /><div class="prep-filter">
   <p class="muted">{{prepared}} of {{prep.length}} ready.{{prepDirty?' Save to keep your changes.':''}}</p>
   <label v-if="prep.length" class="check-label"><input type="checkbox" v-model="showRemaining"/>Remaining only</label>
 </div>
 <p v-if="prep.length && showRemaining && !prepGroups.length" class="muted">Everything is ready.</p><div v-if="!prep.length" class="empty"><h3>Travel a little lighter.</h3><p>Start with four practical reminders, then make this list your own.</p><button :disabled="busy" @click="starterPrep">Use starter checklist</button></div><section v-for="category in prepGroups" :key="category.id" class="prep-group"><h3>{{category.label}}</h3><div v-for="item in category.rows" :key="item.id" class="prep-row"><label class="check-label"><input v-model="item.done" type="checkbox" :disabled="busy" /><span :class="{checked:item.done}">{{item.title}}</span></label><button :aria-label="'Remove '+item.title" @click="prep=prep.filter(p=>p.id!==item.id)" :disabled="busy">×</button></div></section><form class="paper-card prep-add" @submit.prevent="addPrep"><label>New preparation item<input v-model="prepTitle" maxlength="300" placeholder="One less thing to forget" :disabled="busy" /></label><label>Category<select v-model="prepCategory" :disabled="busy"><option v-for="c in categories" :key="c.id" :value="c.id">{{c.label}}</option></select></label><button :disabled="busy||!prepTitle.trim()||prep.length>=200">Add to checklist</button></form></section>
 <TripBudget v-if="tab==='budget'&&trip" :trip="trip" :items="items" @budget="b=>{if(trip)Object.assign(trip,b)}" />
 <section v-if="tab==='keepsakes'"><div class="section-heading"><div><p class="eyebrow">Travel journal</p><h2>Keepsakes</h2></div></div><div class="actions"><RouterLink :to="{path:'/memories/new',query:{trip_id:id}}" class="button primary">Create memory</RouterLink><RouterLink :to="{path:'/journal/new',query:{trip_id:id}}" class="button">Write in journal</RouterLink><button @click="photoOpen=true">Trip photos</button></div><p v-if="linksError" class="notice" role="alert">{{linksError}} <button @click="loadLinks">Retry links</button></p><div class="linked-grid"><RouterLink v-for="m in memories" :key="m.id" :to="'/memories/'+m.id" class="paper-card"><img v-if="m.media?.[0]" :src="m.media[0].file_path" :alt="m.title" loading="lazy" /><span class="eyebrow">Memory · {{m.memory_date}}</span><h3>{{m.title}}</h3></RouterLink><RouterLink v-for="j in journals" :key="j.id" :to="'/journal/'+j.id" class="paper-card"><span class="eyebrow">Journal · {{j.entry_date}}</span><h3>{{j.title}}</h3><p class="muted">{{j.content.slice(0,160)}}</p></RouterLink></div><p v-if="!memories.length&&!journals.length&&!linksError" class="empty">Write a journal entry or create a memory to keep it with this trip.</p></section>
 </div></div>
 </template>
 <AppSheet :model-value="activityOpen" title="Add or edit a place" @update:model-value="closeActivity"><form id="place-form" class="planner-sheet form-grid" @submit.prevent="submitActivity()"><label>Place or activity name<input id="place-title" v-model="activityDraft.title" required maxlength="255" :disabled="busy" /></label><label>Date · optional<input v-model="activityDate" type="date" :disabled="busy" /></label><div class="pair"><label>Start time · optional<input v-model="activityDraft.scheduled_time" type="time" :disabled="busy" /></label><label>End time · optional<input v-model="activityDraft.end_time" type="time" :disabled="busy" /></label></div><label class="check-label"><input v-model="activityDraft.end_day_offset" type="checkbox" :true-value="1" :false-value="0" :disabled="busy" />End on next day</label><p class="muted">Times use the trip’s timezone. Select next day for overnight plans.</p><DestinationPicker v-if="activityOpen" field-label="Location/address · optional" :items="items" :days="days" :date="activityDate" :timezone="trip?.timezone||'Asia/Manila'" @recommend="openRecommended" @plan="reviewPlan=$event" :destination="activityDraft.location_name||''" :location="{destination_latitude:activityDraft.latitude??activityDraft.location?.latitude??null,destination_longitude:activityDraft.longitude??activityDraft.location?.longitude??null,destination_source:activityDraft.location_source||null}" :disabled="busy" @change="updatePlace" /><section v-if="fitAdvice.length" class="fit-advice" aria-label="Itinerary fit"><h3>Before you add this place</h3><p v-for="a in fitAdvice" :key="a" class="muted">{{a}}</p></section><label>Notes<textarea v-model="activityDraft.description" :disabled="busy" /></label><details><summary>More details · category & reservation</summary><div class="form-grid"><label v-if="!activityDraft.scheduled_time">Flexible time label<input v-model="activityDraft.time_label" maxlength="80" placeholder="Afternoon, after lunch, whenever…" :disabled="busy" /></label><label>Category<select v-model="activityDraft.item_type" :disabled="busy"><option value="activity">Activity</option><option value="transport">Transport</option><option value="meal">Meal</option><option value="lodging">Stay</option><option value="other">Other</option></select></label><label v-if="!activityDraft.end_time">Duration in minutes · optional<input v-model.number="activityDraft.duration_minutes" type="number" min="1" max="2880" :disabled="busy" /></label><label>Booking reference<input v-model="activityDraft.booking_reference" maxlength="255" :disabled="busy" /></label><label>Activity status<select v-model="activityDraft.status" :disabled="busy"><option value="planned">Planned</option><option value="visited">Completed</option><option value="skipped">Skipped</option><option value="cancelled">Cancelled</option></select></label><p class="muted">A past time never automatically marks an activity completed.</p></div></details></form><template #footer><p v-if="sheetError" role="alert" class="notice">{{sheetError}}</p><div class="place-footer-actions"><button type="button" :disabled="busy" @click="closeActivity(false)">Cancel</button><button type="button" :disabled="busy" @click="submitActivity(true)">Save &amp; add another</button><button type="submit" form="place-form" class="primary" :disabled="busy">{{busy?'Saving…':sheetError?'Retry':'Save place'}}</button></div></template></AppSheet>
 <AppSheet :model-value="!!namingDay" title="Name this day" @update:model-value="closeDayName"><form class="form-grid" @submit.prevent="saveDayName"><label>Day title · optional<input v-model="dayTitle" maxlength="120" placeholder="A few words for this day" :disabled="busy" /></label><p class="muted">The day number and date stay the same.</p><p v-if="sheetError" role="alert" class="notice">{{sheetError}}</p><div class="sheet-actions"><button type="button" :disabled="busy" @click="closeDayName(false)">Cancel</button><button class="primary" :disabled="busy">Save day title</button></div></form></AppSheet>
 <AppSheet :model-value="detailsOpen" title="Trip details" @update:model-value="closeDetails"><form @submit.prevent="saveDetails"><TripBasicsForm v-if="detailsOpen" v-model="details" @recommend="openRecommended" @plan="reviewPlan=$event" editing :disabled="busy" /><p v-if="sheetError" role="alert" class="notice">{{sheetError}}</p><div class="sheet-actions"><button type="button" :disabled="busy" @click="closeDetails(false)">Cancel</button><button class="primary" :disabled="busy">Save trip details</button></div></form></AppSheet>
 <AppSheet :model-value="!!menuItem" title="Activity options" @update:model-value="!busy&&(menuItem=null)"><div v-if="menuItem" class="form-grid"><h3>{{menuItem.title}}</h3><p v-if="error" role="alert" class="notice">{{error}}</p><label>Move to day<select v-model="moveTarget" :disabled="busy"><option v-for="d in days" :key="d.id" :value="d.id">{{dayLabel(d)}}{{d.date?' · '+niceDate(d.date):''}}</option></select></label><button :disabled="busy||moveTarget===menuItem.trip_day_id" @click="move">Move activity</button><button :disabled="busy" @click="duplicate">Duplicate activity</button><button :disabled="busy" @click="openLinks">Link an existing keepsake</button><RouterLink :to="{path:'/memories/new',query:activityQuery(menuItem)}" class="button">Create memory from this activity</RouterLink><RouterLink :to="{path:'/journal/new',query:activityQuery(menuItem)}" class="button">Reflect in journal</RouterLink><button v-if="!deleteConfirm" @click="deleteConfirm=true" :disabled="busy">Delete place</button><template v-else><p class="muted">Remove this activity? Linked memories and journal entries are kept.</p><button @click="remove" :disabled="busy">Confirm deletion</button></template></div></AppSheet>
 <AppSheet v-model="linkOpen" title="Link a keepsake"><div class="form-grid"><label>Record type<select v-model="linkKind" @change="openLinks"><option value="memories">Memory</option><option value="journal">Journal entry</option></select></label><label>Choose a record<select v-model="linkId" :disabled="linkBusy"><option value="">{{linkBusy?'Loading…':'Choose one of your records'}}</option><option v-for="record in linkOptions" :key="record.id" :value="record.id">{{record.title}}</option></select></label><p class="muted">This updates its trip and activity link. Its writing, photos, and decorations stay intact.</p><p v-if="sheetError" role="alert" class="notice">{{sheetError}}</p><button class="primary" :disabled="busy||linkBusy||!linkId" @click="attach">Save link</button></div></AppSheet>
 <AppSheet v-model="photoOpen" title="Trip photographs"><div class="form-grid"><label>Add trip photos<input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" :disabled="photoBusy" @change="choosePhotos" /></label><p v-if="photoError" class="notice" role="alert">{{photoError}}</p><div class="photo-drafts"><img v-for="p in photoDrafts" :key="p.id" :src="p.url" :alt="p.file.name" /></div><button v-if="photoDrafts.length" class="primary" :disabled="photoBusy" @click="uploadPhotos">{{photoBusy?'Uploading…':'Upload photos'}}</button><div v-for="photo in trip?.media || []" :key="photo.id" class="trip-photo"><img :src="photo.file_path" :alt="photo.original_filename" /><div class="actions"><button @click="cover(photo)" :disabled="busy">{{trip?.cover_media_id===photo.id?'Current cover':'Use as cover'}}</button><button @click="removePhoto(photo)" :disabled="busy">Delete photo</button></div></div></div></AppSheet>
 <AppSheet :model-value="!!planningIdea" title="Plan this idea" @update:model-value="!busy&&(planningIdea=null)"><form v-if="planningIdea" class="form-grid" @submit.prevent="scheduleIdea"><h3>{{planningIdea.title}}</h3><p class="muted">Give this possibility a day. You can add a time later.</p><label>Move to day<select v-model="ideaTarget" :disabled="busy"><option v-for="d in normalDays" :key="d.id" :value="d.id">{{dayLabel(d)}}{{d.date?' · '+niceDate(d.date):''}}</option></select></label><p v-if="error" role="alert" class="notice">{{error}}</p><div class="sheet-actions"><button type="button" :disabled="busy" @click="planningIdea=null">Cancel</button><button class="primary" :disabled="busy||!ideaTarget">{{busy?'Saving…':'Add to itinerary'}}</button></div></form></AppSheet>
<AppSheet :model-value="!!reviewPlan" title="Review suggested stops" @update:model-value="!busy&&(reviewPlan=null)"><p class="muted">These are flexible candidates, not a verified route. Connections and opening hours need checking. Existing stops stay unchanged.</p><div v-for="v in reviewPlan||[]" :key="v.id" class="form-grid paper-card"><label class="check-label"><input v-model="v.selected" type="checkbox" :disabled="busy" />{{v.place.name}}</label><label>Date<input v-model="v.date" type="date" :disabled="busy" /></label><label>Start<input v-model="v.start" type="time" :disabled="busy" /></label><label>End<input v-model="v.end" type="time" :disabled="busy" /></label><label class="check-label"><input v-model="v.nextDay" type="checkbox" :disabled="busy" />Ends next day</label><label>Notes<textarea v-model="v.notes" :disabled="busy" /></label></div><template #footer><p v-if="planError" role="alert">{{planError}}</p><button class="primary" :disabled="busy||!reviewPlan?.some(v=>v.selected)" @click="confirmReview">{{busy?'Saving…':'Add selected stops'}}</button></template></AppSheet></main></template>
<style scoped>
.planner {
 --sea:light-dark(#235e57,#9dd9cd);
 --clay:light-dark(#974529,#f4ae89);
 --rule:light-dark(#8c6e463d,#ffd9a638);
 --paper:var(--vintage-card,light-dark(#fffaf2,#292620));
 max-width:1120px;
 padding-top:14px;
}
.planner .topline{margin-bottom:8px}
.planner .back,.planner .status-note{color:var(--sea)}
.planner .status-note{text-align:right;overflow-wrap:anywhere}
.folder-heading{display:grid;grid-template-columns:98px minmax(0,1fr) auto;align-items:center;gap:20px;padding:10px 0 14px}
.planner .cover-snapshot {
 position:relative;width:98px;height:98px;padding:5px 5px 12px;
 background:var(--paper);border-radius:3px;border:1px solid var(--rule);
 transform:rotate(-4deg);box-shadow:1px 4px 6px #2b170f24
}
.planner .cover-snapshot.illustrated{background:transparent;border:none;box-shadow:none;padding:2px}
.cover-snapshot img{height:100%;width:100%;object-fit:cover}
.cover-snapshot.illustrated img{object-fit:contain}
.cover-snapshot span{position:absolute;right:-3px;bottom:-3px;display:grid;place-items:center;width:27px;height:27px;background:var(--paper);border:1px solid var(--rule);border-radius:100%;font-size:20px;color:var(--sea)}
.folder-heading .eyebrow{color:var(--clay);font-weight:600;overflow-wrap:anywhere}
.eyebrow span::before{content:'  /  ';white-space:pre}
.folder-heading h1{margin:4px 0 0;font-size:clamp(30px,4.2vw,47px);letter-spacing:-.03em}
.folder-heading h1 button{font:inherit;letter-spacing:inherit;color:inherit;text-align:left;display:block;border:0;background:transparent;padding:0;overflow-wrap:anywhere;max-width:100%}
.facts,.trip-actions,.prep-filter{display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px}
.facts,.facts button{font-size:13px;color:var(--sea);overflow-wrap:anywhere}
.facts button{padding:0;border:0;background:none;gap:6px}
.facts button:hover,.folder-heading h1 button:hover{text-decoration:underline;text-underline-offset:4px}
.facts svg,.planner-tabs svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.facts span{border-left:1px solid var(--rule);padding-left:12px;min-width:0}
.trip-actions button{background:transparent;color:var(--sea);font-weight:600;border-color:var(--rule)}
.planner :is(.trip-actions,.prepare-area,.actions) .primary,.planner .prep-add button,.planner .place-footer-actions .primary{
 background:#245f57;color:light-dark(#fffdf8,#fffdf8);border-color:#245f57
}
.planner .trip-actions button:hover,.planner .prepare-area button:enabled:hover{box-shadow:inset 0 0 0 1px currentColor}
.trip-notes{grid-column:1/-1;overflow-wrap:anywhere;margin-top:-12px}
.trip-notes summary{color:var(--sea);font-size:14px}
.trip-notes summary::after{content:'+';margin-left:8px}
.trip-notes[open] summary::after{content:'−'}
.trip-notes p{white-space:pre-wrap;line-height:1.55;font-size:16px;padding:12px 18px;border-left:3px solid var(--clay);background:var(--paper)}
.planner-tabs{display:flex;gap:12px;border-bottom:1px solid var(--rule);margin-bottom:24px}
.planner-tabs button{
 background:transparent;border:none;color:inherit;border-radius:0;padding:10px 12px;
 position:relative;min-width:0;font-size:14px;font-weight:500;min-height:48px;
}
.planner-tabs button:is(:hover,[aria-pressed=true]){color:var(--sea);background:#69948f13}
.planner-tabs button[aria-pressed=true]{box-shadow:inset 0 -3px var(--sea);font-weight:650}
.unsaved-dot{display:block;position:absolute;top:4px;right:0;width:7px;height:7px;background:var(--clay);border-radius:100%}
.discovery-entry{display:grid;gap:14px;background:var(--paper);border-radius:12px;padding:18px;margin-bottom:16px}
.prepare-area{padding:clamp(12px,3vw,26px);border:1px solid var(--rule);border-radius:12px;background:var(--paper)}
.prepare-area .section-heading{margin-top:0}
.prepare-area h2{font-size:28px}
.prep-progress{width:100%;height:8px;accent-color:var(--sea);border:0;border-radius:10px;overflow:hidden}
.prep-progress::-webkit-progress-bar{background:#b2a3854a}
.prep-progress::-webkit-progress-value{background:var(--sea)}
.prep-filter{justify-content:space-between;margin:8px 0}
.prep-filter .muted{color:inherit}
.prepare-area input[type=checkbox]{accent-color:#245f57}
.prep-group{margin-top:18px}
.prep-group h3,.linked-grid .eyebrow{color:var(--clay)}
.prep-row{display:flex;gap:12px;justify-content:space-between;align-items:center;border-bottom:1px dashed var(--rule);padding:5px 0}
.prep-row label{flex:1;min-width:0}
.prep-row span{overflow-wrap:anywhere}
.prep-row button{background:none;border:none;color:var(--clay);font-size:21px}
.checked{text-decoration:line-through;opacity:.7}
.prep-add{display:grid;gap:14px;margin-top:20px;box-shadow:none}
.linked-grid{display:grid;gap:20px;margin:20px 0}
.linked-grid a{min-width:0;overflow-wrap:anywhere}
.linked-grid a:hover{border-color:var(--sea)}
.linked-grid img{width:100%;height:200px;object-fit:contain;background:#b5ac8024;margin-bottom:18px}
.linked-grid h3{margin:8px 0}
.photo-drafts{display:flex;gap:10px;overflow-x:auto}
.photo-drafts img{width:90px;height:90px;object-fit:contain}
.trip-photo img{width:100%;max-height:260px;object-fit:contain;background:#b5ac8024;margin-bottom:10px}
.planner-sheet :deep(input),.planner-sheet :deep(textarea),.planner-sheet :deep(select){font-size:16px}
@media(min-width:780px){
 .prep-add{grid-template-columns:minmax(0,1fr) 240px auto;align-items:end}
 .linked-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:779px){
 .folder-heading{grid-template-columns:74px minmax(0,1fr);gap:10px 16px}
 .folder-heading h1{font-size:29px}
 .folder-heading .eyebrow{font-size:10px}
 .planner .cover-snapshot{width:74px;height:74px}
 .trip-actions{grid-column:1/-1}
 .trip-actions button{flex:1;padding:8px 6px;font-size:13px}
 .facts{gap:4px 8px;font-size:12px}
 .facts button{font-size:12px}
 .facts span{padding-left:8px}
 .trip-notes{margin-top:0}
 .planner-tabs{display:grid;grid-template-columns:1.12fr .8fr 1fr .95fr 1.26fr;gap:0;margin-bottom:16px}
 .planner-tabs button{font-size:clamp(11px,3.15vw,14px);padding:8px 0;flex-direction:column;gap:5px}
 .planner .topline{font-size:12px}
 .planner .back{flex-shrink:0}
 .planner .status-note{max-width:60%}
 .prepare-area .section-heading{flex-wrap:wrap;gap:8px}
 .prepare-area h2{font-size:25px}
 .prepare-area .section-heading button{font-size:13px;padding:8px}
}
@media(max-width:600px){
 .planner{padding:10px 14px 32px}
 .planner-sheet .sheet-actions button{flex:1 1 110px}
}
</style>
<style scoped>.place-footer-actions{display:flex;gap:8px;flex-wrap:wrap}.place-footer-actions button{flex:1 1 auto;padding:10px;font-size:13px}.place-footer-actions .primary{flex-grow:2}.planner-sheet.form-grid{gap:16px}.planner-sheet .pair{grid-template-columns:repeat(2,minmax(0,1fr))}.planner-sheet .pair label{font-size:13px}.planner-sheet .pair input{padding:10px 8px}.planner :deep(.sheet-footer .notice){margin:0 0 10px;padding:10px;font-size:13px}</style>

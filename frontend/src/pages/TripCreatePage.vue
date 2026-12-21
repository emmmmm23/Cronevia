<script setup lang="ts">
import {ref,computed,onMounted,onBeforeUnmount} from 'vue'
import {useRoute,useRouter,RouterLink,onBeforeRouteLeave} from 'vue-router'
import api from '@/services/api.service'
import type {Trip} from '@/types'
import {destinationFields} from '@/types/destination'
import TripBasicsForm,{type TripDraft} from '@/components/trips/TripBasicsForm.vue'
import TripLandscape from '@/components/trips/TripLandscape.vue'
import TimezonePicker from '@/components/trips/TimezonePicker.vue'
import {addDays} from '@/types/planner-notes'
import {animate} from 'animejs'
import {dateError,plannerError} from '@/composables/tripPlanner'
import {useEditingViewport} from '@/composables/useEditingViewport'
import '@/styles/field-notes.css'
import SignInAgain from '@/components/shared/SignInAgain.vue'
import {isSignInRequired} from '@/services/request-errors'
import {discoveryHandoff} from '@/composables/discoverySession'
import type {Place} from '@/types/discovery'
import type {SuggestedVisit} from '@/composables/discovery'
function recommend(place:Place,date:string){discoveryHandoff.value={place,date};void router.push('/trips/'+id+'?discover=1')}
function review(visits:SuggestedVisit[]){discoveryHandoff.value={visits,date:''};void router.push('/trips/'+id+'?discover=1')}
const route=useRoute(),router=useRouter(),id=route.params.id as string|undefined,draftKey=crypto.randomUUID()
useEditingViewport()
const draft=ref<TripDraft>({title:'',destination:'',start:'',end:'',undecided:true,description:'',timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',status:'planning'})
const ticket=ref<HTMLElement>()
const duration=computed(()=>{
 const {start,end}=draft.value
 if((id && draft.value.undecided) || !start || (end && end<start))return 0
 return Math.round((Date.parse(end||start)-Date.parse(start))/86400000)+1
})
const shortDate=(day:string)=>new Date(day+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
function setLength(days:number){
 const d=draft.value
 if(d.start)d.end=addDays(d.start,days-1)
}
let intro:ReturnType<typeof animate>|undefined
onMounted(()=>{
 if(ticket.value && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
  intro=animate(ticket.value,{y:[10,0],opacity:[0.65,1],duration:320,ease:'outCubic'})
 }
})
onBeforeUnmount(()=>intro?.revert())
const snapshot=()=>JSON.stringify(draft.value)
const loading=ref(!!id),ready=ref(!id),saving=ref(false),error=ref(''),baseline=ref(snapshot())
const createdId=ref(''),savedFields=ref(''),needsSignIn=ref(false)
const dirty=computed(()=>ready.value&&snapshot()!==baseline.value)
onMounted(async()=>{if(!id)return;try{const t=(await api.get<{data:Trip}>('/trips/'+id)).data.data;draft.value={title:t.title,destination:t.destination||'',...destinationFields(t),start:t.start_date||'',end:t.end_date||'',undecided:!t.start_date,description:t.description||'',timezone:t.timezone||'',status:t.status};baseline.value=snapshot();ready.value=true}catch{error.value='This trip couldn’t be opened. Reload to try again.'}finally{loading.value=false}})
async function save(){
 if(saving.value||needsSignIn.value||!ready.value||!draft.value.title.trim())return
 const d=draft.value
 const flexible=id?d.undecided:!d.start&&!d.end
 error.value=!id&&d.end&&!d.start?'Choose a start date or clear the end date.':dateError(d.start,d.end,flexible)
 if(error.value)return
 saving.value=true
 try{
  const fields={
   title:d.title.trim(),destination:d.destination.trim()||null,description:d.description.trim()||null,
   start_date:flexible?null:d.start,end_date:flexible?null:d.end||d.start,timezone:d.timezone||null,
  }
  if(id){
   await api.put('/trips/'+id,{...fields,...destinationFields(d),status:d.status})
  }else{
   // The draft RPC returns the original row if a previous reply was lost.
   if(!createdId.value){
    const saved=(await api.post<{data:Trip}>('/trips',{...fields,draft_key:draftKey})).data.data
    createdId.value=saved.id
    savedFields.value=JSON.stringify(Object.fromEntries(Object.keys(fields).map(key=>[
      key, key in saved ? saved[key as keyof Trip] : fields[key as keyof typeof fields]
    ])))
   }
   if(savedFields.value!==JSON.stringify(fields)){
    await api.put('/trips/'+createdId.value,fields)
    savedFields.value=JSON.stringify(fields)
   }
  }
  baseline.value=snapshot()
 }catch(e){needsSignIn.value=isSignInRequired(e);error.value=needsSignIn.value?'':plannerError(e);saving.value=false;return}
 try{const failure=await router.replace('/trips/'+(id||createdId.value)+(route.query?.from==='discovery'?'?discover=1':''));if(failure)throw failure}
 catch{error.value='Your trip is saved. We couldn’t open it yet. Retry opening your itinerary.'}
 finally{saving.value=false}
}
function close(){if(!saving.value)void router.push('/trips')}
function beforeUnload(e:BeforeUnloadEvent){if(dirty.value){e.preventDefault();e.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',beforeUnload));onBeforeUnmount(()=>window.removeEventListener('beforeunload',beforeUnload));onBeforeRouteLeave(()=>!dirty.value||confirm('Leave without saving your trip details?'))
</script>
<template>
 <main class="field-notes setup">
  <RouterLink :to="id?'/trips/'+id:'/trips'" class="back">← Back to {{id?'trip':'Trips'}}</RouterLink>
  <p v-if="loading" role="status">Opening your trip…</p>
  <p v-else-if="!ready" role="alert">{{error}}</p>
  <section v-else ref="ticket" class="ticket" :class="{editing:id}">
    <div class="landscape"><TripLandscape/></div>
    <div class="body">
      <header>
        <p class="kicker">{{id?'Travel plans':'New trip'}}</p>
        <h1 id="trip-heading">{{id?'Trip details':'Where are we going?'}}</h1>
        <p v-if="!id" class="hint">Only the name is required. You can add places later.</p>
      </header>
      <form aria-labelledby="trip-heading" @submit.prevent="save">
        <TripBasicsForm v-if="id" v-model="draft" @recommend="recommend" @plan="review" editing :disabled="saving"/>
        <template v-else>
          <div class="fields">
            <label>Trip name<input v-model="draft.title" required maxlength="255" placeholder="A weekend in Tagaytay" :disabled="saving"></label>
            <label>Destination<input v-model="draft.destination" maxlength="255" placeholder="City, island or region" :disabled="saving"></label>
          </div>
          <div class="fields dates">
            <label>Start date<input v-model="draft.start" type="date" :disabled="saving"></label>
            <label>End date<input v-model="draft.end" type="date" :min="draft.start" :disabled="saving"></label>
          </div>
          <div v-if="draft.start || draft.end" class="length">
            <button v-for="n in [1,2,3,7]" :key="n" type="button" :disabled="saving || !draft.start" :aria-pressed="duration===n" @click="setLength(n)">{{n===1?'Day trip':n+' days'}}</button>
            <button type="button" :disabled="saving" @click="draft.start=''; draft.end=''">Clear dates</button>
          </div>
          <details class="extras">
            <summary>Notes &amp; time zone</summary>
            <label>Trip notes<textarea v-model="draft.description" placeholder="Things to try, reminders or booking details" :disabled="saving"/></label>
            <TimezonePicker v-model="draft.timezone" :disabled="saving"/>
          </details>
        </template>
        <SignInAgain v-if="needsSignIn" @restored="needsSignIn=false"/>
        <p v-if="error" role="alert" class="notice">{{error}}</p>
        <footer>
          <div class="summary" aria-live="polite">
            <strong>{{draft.destination.trim() || draft.title.trim() || 'Your itinerary'}}</strong>
            <span v-if="duration">{{shortDate(draft.start)}}{{duration>1?' – '+shortDate(draft.end):''}} · {{duration===1?'Day trip':duration+' days'}}</span>
            <span v-else>{{(id && draft.undecided) || (!draft.start && !draft.end) ? 'Flexible dates' : 'Check dates'}}</span>
          </div>
          <button v-if="!id" class="cancel" type="button" :disabled="saving" @click="close">Cancel</button>
          <button class="primary" :disabled="saving||needsSignIn||!draft.title.trim()">
            {{saving?(id?'Saving…':createdId?'Opening…':'Creating…'):error?'Retry':id?'Save details':createdId?'Open itinerary':'Create trip'}}
            <span v-if="!id" aria-hidden="true">→</span>
          </button>
        </footer>
      </form>
    </div>
  </section>
 </main>
</template>

<style scoped>
.setup{
  --sea:light-dark(#205e5a,#a0ddd0);
  --rust:light-dark(#a2452d,#f6b69a);
  --line:light-dark(#dacdb9,#584e40);
  --tone:light-dark(#655645,#d4c8b5);
  max-width:860px;padding-top:12px;min-height:calc(100dvh - 58px)
}
.setup .back{color:var(--sea);font-weight:600;margin-bottom:6px}
.ticket{border:1px solid var(--line);background:#fdfaf5;box-shadow:0 4px 0 -1px #ae95783b,0 18px 42px #39291313;border-radius:16px}
.landscape{border-radius:15px 15px 0 0;overflow:hidden}
.body{padding:clamp(18px,3vw,34px) clamp(18px,4vw,42px) 22px}
.kicker{font:600 12px/1.4 'Courier New',monospace;text-transform:uppercase;letter-spacing:.13em;color:var(--rust)}
.setup h1{font:600 clamp(30px,4vw,42px)/1.1 'Crimson Text',Georgia,serif;letter-spacing:-.025em;margin:5px 0;color:var(--sea)}
.hint{color:var(--tone);font-size:14px;line-height:1.5}
form{display:grid;gap:18px;margin-top:24px;min-width:0;grid-template-columns:minmax(0,1fr)}
.fields{display:grid;gap:16px;grid-template-columns:repeat(2,minmax(0,1fr))}
.fields label,.extras label{min-width:0;font-weight:550;color:var(--tone)}
.setup .fields input,.setup .extras textarea{border-color:var(--line);background:#fffdf5;font:400 16px/1.4 system-ui,sans-serif;min-width:0;max-width:100%}
.length,footer{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.length button{background:none;color:var(--sea);padding:7px 11px;font-size:13px}
.length button:last-child{border:0;color:var(--rust)}
.setup .primary,.length button[aria-pressed=true]{color-scheme:light;color:#fffcf5;background:#205e5a;border-color:#205e5a}
.setup .primary{min-width:150px;font-weight:600;min-height:48px}
.setup .primary:enabled:hover{background:#184842}
.extras summary{color:var(--sea);gap:10px;font-weight:550;font-size:14px}
.extras summary:before{content:'+';font-size:20px}
.extras[open] summary:before{content:'−'}
.extras label{margin-bottom:14px}
footer{border-top:1px dashed var(--line);padding-top:18px}
.summary{display:grid;gap:4px;flex:1;min-width:0;color:var(--tone);font-size:13px}
.summary strong{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font:600 18px 'Crimson Text',Georgia,serif;color:var(--sea)}
.setup .cancel{border-color:transparent;background:none;color:var(--tone)}
@media(max-width:600px){
 .setup{padding:4px 12px 32px}
 .setup .back{margin-bottom:0}
 .fields:not(.dates){grid-template-columns:minmax(0,1fr)}
 .fields,.setup form{gap:12px}
 .setup form{margin-top:16px}
 .summary{flex-basis:100%;margin-bottom:8px}
 .setup .primary{flex:1}
 .fields.dates input{padding:6px;font-size:14px}
 .length{gap:4px}
 .length button{flex:1 0 auto;padding:6px 4px;font-size:12px}
 .landscape :deep(svg){height:108px}
}
@media(max-width:359px){.fields.dates{grid-template-columns:minmax(0,1fr)}}
</style>

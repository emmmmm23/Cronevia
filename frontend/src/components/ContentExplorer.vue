<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { stagger } from 'animejs'
import { supabase } from '@/lib/supabase'
import { requireUser } from '@/services/supabase-api'
import { usePaperMotion } from '@/composables/usePaperMotion'
import SavedPlacesMap from '@/components/SavedPlacesMap.vue'

type Kind = 'Journal' | 'Trip' | 'Memory'
type Entry = { id:string; title:string; date:string; type:Kind; to:string; location:string; excerpt:string; year:number; latitude:number|null; longitude:number|null; emoji:string|null }
const props=defineProps<{mode:'timeline'|'search'|'anniversary'|'map'}>()
const route=useRoute()
const entries=ref<Entry[]>([]),query=ref(''),kind=ref('All'),loading=ref(true),error=ref(''),selected=ref<string|null>(null)
const copy={
 timeline:{title:'A life in little moments.',description:'Every note, place, and journey, gathered along the way.'},
 search:{title:'Find the feeling again.',description:'Search the words, places, and days you have kept.'},
 anniversary:{title:'On this day.',description:'Small windows back into days that still matter.'},
 map:{title:'The world, in your footsteps.',description:'A map of the places woven into your memories.'}
} as const
const title=computed(()=>copy[props.mode])
const kinds=computed(()=>['All',...new Set(entries.value.map(e=>e.type))])
const results=computed(()=>entries.value.filter(e=>{
  const matchesKind=kind.value==='All'||e.type===kind.value
  const term=query.value.trim().toLowerCase()
  const matchesQuery=!term||`${e.title} ${e.location} ${e.excerpt}`.toLowerCase().includes(term)
  if(props.mode==='anniversary'){
    const now=new Date(), today=`${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
    return matchesKind&&e.date.slice(5,10)===today&&e.year<now.getFullYear()
  }
  if(props.mode==='map') return matchesKind&&e.latitude!==null&&e.longitude!==null&&matchesQuery
  return matchesKind&&matchesQuery
}))
const years=computed(()=>[...new Set(results.value.map(e=>e.year))])
const count=(type:string)=>type==='All'?entries.value.length:entries.value.filter(e=>e.type===type).length
const featured=computed(()=>results.value[0]??null)
const selectedEntry=computed(()=>results.value.find(e=>e.id===selected.value)??null)
function dateLabel(value:string){return new Date(`${value}T12:00:00`).toLocaleDateString('en-PH',{month:'long',day:'numeric',year:'numeric'})}
const stamp=(value:string)=>new Date(`${value}T12:00:00`).toLocaleDateString('en-GB',{day:'2-digit',month:'short'}).toUpperCase()
const today=new Date()
function kindLabel(type:Kind){return type==='Journal'?'A page from your journal':type==='Trip'?'A journey you planned':'A memory you saved'}
async function load(){loading.value=true;error.value='';entries.value=[]
 try{
  const user=await requireUser()
  for(const table of ['journal_entries','trips','memories'] as const){
   for(let offset=0;;offset+=500){
    let request=supabase.from(table).select('*').eq('user_id',user.id).is('deleted_at',null).order('id').range(offset,offset+499)
    if(route.params.tripId)request=table==='trips'?request.eq('id',String(route.params.tripId)):request.filter('trip_id','eq',String(route.params.tripId))
    const {data,error:problem}=await request;if(problem)throw problem
    for(const row of data||[]){
      const date=('entry_date'in row?row.entry_date:'start_date'in row?row.start_date:'memory_date'in row?row.memory_date:null)||row.created_at.slice(0,10)
      entries.value.push({id:row.id,title:row.title,date,type:table==='journal_entries'?'Journal':table==='trips'?'Trip':'Memory',to:`/${table==='journal_entries'?'journal':table}/${row.id}`,
       location:'location_name'in row?row.location_name||'':'destination'in row?row.destination||'':'',excerpt:'content'in row?row.content:'description'in row?row.description||'':'',year:Number(date.slice(0,4)),
       latitude:('latitude'in row?row.latitude:'destination_latitude'in row?row.destination_latitude:null)??null,longitude:('longitude'in row?row.longitude:'destination_longitude'in row?row.destination_longitude:null)??null,emoji:'mood_emoji'in row?row.mood_emoji:null})
    }
    if(!data||data.length<500)break
   }
  }
  entries.value.sort((a,b)=>b.date.localeCompare(a.date))
 }catch(e){error.value=(e as Error).message||'Your archive could not be loaded.'}finally{loading.value=false}
}
const page=ref<HTMLElement>(),play=usePaperMotion()
const all=(selector:string)=>()=>[...page.value?.querySelectorAll(selector)??[]].slice(0,9)
function settle(){
 if(props.mode==='anniversary')void play(all('.then-page'),{opacity:[0,1],y:[18,0],rotate:[2,.4],duration:420})
 else if(props.mode==='search')void play(all('.cards>li'),{opacity:[0,1],y:[10,0],delay:stagger(35),duration:260})
 else if(props.mode==='timeline')void play(all('.year li'),{opacity:[0,1],x:[-10,0],delay:stagger(45),duration:300})
}
watch(kind,settle)
onMounted(async()=>{
 // Today's leaf swings down from its binding while the archive loads.
 if(props.mode==='anniversary')void play(all('.leaf'),{opacity:[0,1],rotateX:[-70,0],rotate:[0,-2],duration:480})
 await load();settle()
})
</script>
<template>
 <div ref="page" class="archive" :class="`by-${mode}`">
  <header class="archive-head">
   <!-- The leaf torn from today's calendar. -->
   <div v-if="mode==='anniversary'" class="leaf" aria-hidden="true"><i></i><span>{{today.toLocaleDateString('en-GB',{month:'long'})}}</span><b>{{today.getDate()}}</b></div>
   <div>
    <h1>{{title.title}}</h1><p>{{title.description}}</p>
    <p v-if="mode==='anniversary'" class="sr-only">Today is {{today.toLocaleDateString('en-PH',{month:'long',day:'numeric'})}}.</p>
    <div v-if="mode!=='anniversary'" class="find">
     <label><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 5 5"/></svg><input v-model="query" type="search" :placeholder="mode==='map'?'Find a saved place…':'Search your archive…'" :aria-label="mode==='map'?'Search saved places':'Search entries, places and notes'" /></label>
     <RouterLink v-if="mode==='search'" class="quiet-link" :to="{name:'journal.create'}">Write a page</RouterLink>
    </div>
   </div>
  </header>

  <p v-if="loading" class="gathering" role="status">Gathering your pages…</p>
  <div v-else-if="error" class="blank" role="alert"><h2>Your archive is just out of reach.</h2><p>{{error}}</p><button class="pen" @click="load">Try again</button></div>

  <template v-else-if="mode==='map'">
   <p class="tally"><strong>{{results.length}}</strong> {{results.length===1?'place':'places'}} remembered.<template v-if="results.length"> Select a note to see where that moment lives.</template></p>
   <SavedPlacesMap :places="results" :selected-id="selected" @select="selected=$event" />
   <article v-if="selectedEntry" class="card picked"><p class="card-line"><time>{{dateLabel(selectedEntry.date)}}</time><span>{{selectedEntry.type}}</span></p><h2><RouterLink :to="selectedEntry.to">{{selectedEntry.title}}</RouterLink></h2><p v-if="selectedEntry.location">{{selectedEntry.location}}</p><RouterLink class="quiet-link" :to="selectedEntry.to">Open memory</RouterLink></article>
   <div v-else-if="!results.length" class="blank"><h2>Your map is waiting for its first pin.</h2><p>Add a place while writing a journal page, planning a trip, or saving a memory. Notes without saved coordinates stay off the map.</p><RouterLink class="pen" :to="{name:'journal.create'}">Write about a place</RouterLink></div>
  </template>

  <template v-else-if="mode==='anniversary'">
   <article v-if="featured" class="then">
    <p class="then-year" aria-hidden="true">{{featured.year}}</p>
    <div class="then-page">
     <p class="card-line"><time :datetime="featured.date">{{dateLabel(featured.date)}}</time><span>{{kindLabel(featured.type)}}</span></p>
     <h2>{{featured.title}}<span v-if="featured.emoji" aria-hidden="true"> {{featured.emoji}}</span></h2>
     <p class="then-text">{{featured.excerpt||'You left this day a place in your story.'}}</p>
     <p v-if="featured.location" class="place">{{featured.location}}</p>
     <RouterLink class="pen" :to="featured.to">Return to this day</RouterLink>
    </div>
   </article>
   <section v-if="results.length>1" class="others"><h2>And in the years around it</h2>
    <ol><li v-for="entry in results.slice(1)" :key="entry.id"><RouterLink :to="entry.to" :aria-label="`Open ${entry.title}`"><b>{{entry.year}}</b><span><strong>{{entry.title}}</strong><small>{{entry.excerpt||entry.location||'A day you chose to remember.'}}</small></span><em>{{entry.type}}</em></RouterLink></li></ol>
   </section>
   <div v-else-if="!featured" class="blank"><h2>No note from this date yet.</h2><p>Every good story starts somewhere. Leave a page for your future self to find.</p><RouterLink class="pen" :to="{name:'journal.create'}">Write today’s page</RouterLink></div>
  </template>

  <template v-else>
   <!-- File dividers: each kind of page has its own tab. -->
   <div class="dividers" role="group" :aria-label="mode==='search'?'Filter search results':'Filter timeline'"><button v-for="option in kinds" :key="option" :aria-pressed="kind===option" @click="kind=option">{{option}}<small>{{count(option)}}</small></button></div>
   <div class="drawer">
    <p v-if="results.length" class="tally" role="status"><template v-if="mode==='search'"><strong>{{results.length}}</strong> {{results.length===1?'card':'cards'}} found</template><template v-else><strong>{{results.length}}</strong> {{results.length===1?'moment':'moments'}} across <strong>{{years.length}}</strong> {{years.length===1?'year':'years'}}</template></p>
    <div v-if="!results.length" class="blank">
     <template v-if="query"><h2>Nothing in the archive matches that search.</h2><p>Try another title or location, or clear the search.</p><button class="pen" @click="query='';kind='All'">Clear search</button></template>
     <template v-else-if="mode==='search'"><h2>Start with a word, a place, or a feeling.</h2><p>Your pages will be easy to find here whenever you need them.</p><RouterLink class="pen" :to="{name:'journal.create'}">Write a page</RouterLink></template>
     <template v-else><h2>A good story can start today.</h2><p>Your timeline will grow as you save journal pages, trips, and memories.</p><RouterLink class="pen" :to="{name:'journal.create'}">Write your first page</RouterLink></template>
    </div>
    <ul v-else-if="mode==='search'" class="cards">
     <li v-for="entry in results" :key="entry.id" class="card"><p class="card-line"><time :datetime="entry.date">{{dateLabel(entry.date)}}</time><span>{{entry.type}}</span></p><h2><RouterLink :to="entry.to">{{entry.title}}</RouterLink></h2><p v-if="entry.location" class="place">{{entry.location}}</p><p class="excerpt">{{entry.excerpt||'A day kept in your archive.'}}</p></li>
    </ul>
    <section v-for="year in years" v-else :key="year" class="year">
     <h2>{{year}}</h2>
     <ol><li v-for="entry in results.filter(row=>row.year===year)" :key="entry.id"><RouterLink :to="entry.to"><time :datetime="entry.date">{{stamp(entry.date)}}</time><span class="moment"><strong>{{entry.title}}<span v-if="entry.emoji" aria-hidden="true"> {{entry.emoji}}</span></strong><small>{{entry.type}}<template v-if="entry.location">, {{entry.location}}</template></small><span class="excerpt">{{entry.excerpt||'A page you chose to keep.'}}</span></span></RouterLink></li></ol>
    </section>
   </div>
  </template>
 </div>
</template>
<style scoped>
.archive{max-width:1120px;margin:auto;padding:42px 32px 80px;color:#3d322b}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.archive-head{display:flex;align-items:center;gap:40px;margin-bottom:34px}
.archive-head>div:last-child{flex:1;min-width:0}
.archive-head h1{margin:0 0 8px;font:400 clamp(38px,5vw,58px)/1.05 'IM Fell English',Georgia,serif;color:#1f2a44;text-wrap:balance}
.archive-head p{margin:0;font:italic 20px/1.45 'Crimson Text',Georgia,serif;color:#493020}
.find{display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px;margin-top:24px}
.find label{display:flex;align-items:center;gap:12px;flex:1 1 280px;max-width:620px;border-bottom:2px solid #493020;color:#493020}
.find label:focus-within{outline:2px solid #2f4b7c;outline-offset:4px}
.find svg{width:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.find input{width:100%;min-height:52px;border:0;outline:0;background:transparent;color:#1f2a44;font:20px 'Courier Prime','Courier New',monospace}
.find input::placeholder{color:#71583e;opacity:1}
.quiet-link{display:inline-flex;align-items:center;min-height:44px;font:600 17px 'Crimson Text',Georgia,serif;color:#7b0323;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.pen{display:inline-flex;align-items:center;min-height:46px;padding:9px 20px;border-radius:2px;background:#1f2a44;color:#fdfaf5;font:600 17px 'Crimson Text',Georgia,serif;box-shadow:3px 3px 0 #c99a2e;cursor:pointer}
.pen:hover{background:#2f4b7c}
.archive :is(a,button):focus-visible{outline:2px solid #2f4b7c;outline-offset:3px}
.gathering,.tally{font:italic 18px/1.5 'Crimson Text',Georgia,serif;color:#71583e}
.gathering{padding:60px 0;text-align:center}
.tally{margin:0 0 20px}.tally strong{font-weight:600;color:#3d322b}

.dividers{display:flex;gap:5px;padding:0 14px;overflow-x:auto;scrollbar-width:none}
.dividers button{flex:none;min-height:46px;padding:8px 20px;border:1px solid #c3ab85;border-bottom:0;border-radius:9px 9px 0 0;background:#e9dcc0;color:#493020;font:700 15px 'Courier Prime','Courier New',monospace;cursor:pointer}
.dividers button:hover{background:#f3e7c9}
.dividers button[aria-pressed=true]{position:relative;z-index:1;margin-bottom:-1px;padding-bottom:9px;background:#fcfaf5;color:#7b0323}
.dividers button:focus-visible{outline-offset:-4px}
.dividers small{margin-left:9px;font-size:13px;font-weight:400}
.drawer{padding:26px 28px 34px;border:1px solid #c3ab85;background:#fcfaf5}

/* Library index cards. */
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:20px;list-style:none;margin:0;padding:0}
.card{position:relative;padding:0 18px 18px;color:#1f2a44;color-scheme:light;background:#fffdf3;border:1px solid #d7c7b3;box-shadow:0 8px 14px -12px #2b1f1788}
.card:has(h2 a:hover){border-color:#7b0323}
.card-line{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 12px;margin:0;font:14px/1.4 'Courier Prime','Courier New',monospace;color:#54493f}
.card .card-line{margin:0 -18px 14px;padding:12px 18px 9px;border-bottom:2px solid #c75050aa}
.card h2{margin:0 0 4px;font:400 24px/1.2 'IM Fell English',Georgia,serif;overflow-wrap:anywhere}
.cards h2 a::after{content:'';position:absolute;inset:0}
.card a:hover{color:#7b0323}
.card p:not(.card-line){margin:0}
.place{font:italic 16px/1.4 'Crimson Text',Georgia,serif;color:#54493f}
.excerpt{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font:17px/1.5 'Crimson Text',Georgia,serif}
.card .excerpt{margin-top:8px!important}
.picked{max-width:520px;margin-top:20px;padding-bottom:6px}

/* Timeline: a red thread with each moment tied to it. */
.year{display:grid;grid-template-columns:150px minmax(0,1fr);gap:24px}
.year>h2{position:sticky;top:20px;align-self:start;margin:4px 0;font:400 58px/1 'IM Fell English',Georgia,serif;font-variant-numeric:lining-nums;color:#7b0323}
.year ol{list-style:none;margin:0;padding:0 0 22px 26px;background:linear-gradient(#a8323f,#a8323f) 0 0/2px 100% no-repeat}
.year li{position:relative}
.year li::before{content:'';position:absolute;left:-32px;top:30px;width:14px;height:14px;border:2px solid #a8323f;border-radius:50%;background:#fcfaf5}
.year li a{display:grid;grid-template-columns:78px minmax(0,1fr);gap:18px;padding:18px 0;border-bottom:1px solid #d7c7b3}
.year time{align-self:start;justify-self:start;margin-top:4px;padding:5px 7px 3px;border:2px solid #4b4f8f;border-radius:3px;font:700 13px/1.2 'Courier Prime','Courier New',monospace;color:#4b4f8f;transform:rotate(-3deg);white-space:nowrap}
.moment{display:grid;gap:2px}
.moment strong{font:400 24px/1.25 'IM Fell English',Georgia,serif;color:#1f2a44;overflow-wrap:anywhere}
.year a:hover strong,.others a:hover strong{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.moment small{font:italic 16px/1.4 'Crimson Text',Georgia,serif;color:#71583e}

/* On this day. */
.leaf{position:relative;display:grid;justify-items:center;width:150px;flex:none;padding-bottom:12px;background:#fffdf3;border:1px solid #d7c7b3;color:#1f2a44;color-scheme:light;transform-origin:top;transform:rotate(-2deg);box-shadow:3px 5px 0 -1px #efe2c6,3px 5px 0 0 #d7c7b3,6px 12px 20px -10px #2b1f1766}
.leaf i{width:100%;height:16px;margin-bottom:8px;background:#7b0323}
.leaf span{font:600 17px/1.2 'Crimson Text',Georgia,serif;color:#7b0323}
.leaf b{font:400 88px/1 'IM Fell English',Georgia,serif;font-variant-numeric:lining-nums}
.then{display:grid;grid-template-columns:minmax(150px,240px) minmax(0,1fr);gap:36px;align-items:start;padding-top:34px;border-top:3px double #c3ab85}
.then-year{margin:0;font:400 clamp(70px,9vw,112px)/.9 'IM Fell English',Georgia,serif;font-variant-numeric:lining-nums;color:#7b0323}
.then-page{padding:26px 32px 32px;color:#1f2a44;color-scheme:light;background:#fffdf3;border:1px solid #d7c7b3;box-shadow:0 12px 22px -18px #2b1f1799;transform:rotate(.4deg)}
.then-page h2{margin:14px 0 8px;font:400 clamp(28px,3.4vw,40px)/1.15 'IM Fell English',Georgia,serif;overflow-wrap:anywhere}
.then-text{margin:0 0 16px;font:20px/1.6 'Crimson Text',Georgia,serif;color:#493020;display:-webkit-box;-webkit-line-clamp:8;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.then-page .place{margin:0 0 18px}
.others{margin-top:46px}
.others h2{margin:0;padding-bottom:6px;border-bottom:1px solid #c3ab85;font:400 26px/1.2 'IM Fell English',Georgia,serif;color:#493020}
.others ol{list-style:none;margin:0;padding:0}
.others a{display:grid;grid-template-columns:90px minmax(0,1fr) auto;gap:18px;align-items:baseline;padding:16px 0;border-bottom:1px solid #d7c7b3}
.others b{font:400 30px/1 'IM Fell English',Georgia,serif;color:#7b0323}
.others strong{display:block;font:400 22px/1.25 'IM Fell English',Georgia,serif;overflow-wrap:anywhere}
.others small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:17px/1.4 'Crimson Text',Georgia,serif;color:#71583e}
.others em{font:14px 'Courier Prime','Courier New',monospace;color:#71583e}

.blank{max-width:520px;margin:auto;padding:36px 0;text-align:center}
.by-anniversary .blank{max-width:none;padding-top:40px;border-top:3px double #c3ab85}
.blank h2{margin:0 0 8px;font:400 30px/1.2 'IM Fell English',Georgia,serif;color:#493020;text-wrap:balance}
.blank p{max-width:30em;margin:0 auto 22px;font:18px/1.55 'Crimson Text',Georgia,serif;color:#71583e}
.by-map{padding:20px 0 0}.by-map .archive-head h1{font-size:34px}

@media(max-width:700px){
 .archive{padding:28px 16px 56px}.by-map{padding-inline:0}
 .archive-head{gap:22px;align-items:flex-start;margin-bottom:26px}
 .leaf{width:104px}.leaf b{font-size:60px}
 .dividers{padding:0 6px}.dividers button{padding-inline:13px}.dividers small{margin-left:6px}
 .drawer{padding:20px 16px 26px}
 .year{grid-template-columns:minmax(0,1fr);gap:8px}.year>h2{position:static;font-size:44px}
 .year ol{padding-left:20px}.year li::before{left:-26px}
 .year li a{grid-template-columns:minmax(0,1fr);gap:8px}
 .then{grid-template-columns:minmax(0,1fr);gap:14px;padding-top:22px}.then-page{padding:20px 20px 26px}
 .others a{grid-template-columns:66px minmax(0,1fr);gap:4px 12px}.others em{grid-column:2}
}
</style>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { usePaperMotion } from '@/composables/usePaperMotion'
import { supabase } from '@/lib/supabase'
import { requireUser } from '@/services/supabase-api'
import type { Database } from '@/types/database.types'
const letters=ref<Database['public']['Tables']['future_letters']['Row'][]>([]), subject=ref(''), body=ref(''), date=ref(''), error=ref(''), saving=ref(false), loading=ref(true)
async function load(){const user=await requireUser();const result=await supabase.from('future_letters').select('*').eq('user_id',user.id).order('scheduled_for');if(result.error)throw result.error;letters.value=result.data}
onMounted(()=>{void load().catch(e=>error.value=e.message).finally(()=>loading.value=false)})
const day=(value:string)=>value&&!isNaN(+new Date(value))?new Date(value).toLocaleDateString('en-GB',{day:'2-digit',month:'short'}).toUpperCase():''
const desk=ref<HTMLElement>(),play=usePaperMotion()
// The postmark lands whenever a delivery day is chosen.
const press=(el:()=>Element|null|undefined)=>play(el,{opacity:[0,.85],scale:[1.7,1],rotate:[-24,-11],duration:260,ease:'outBack(1.4)'})
watch(()=>date.value.slice(0,10),value=>{if(value)void press(()=>desk.value?.querySelector('.paper .postmark'))})
watch(error,async value=>{if(!value)return;await nextTick();desk.value?.querySelector<HTMLElement>('.alert')?.focus()})
const mark=computed(()=>({day:day(date.value),year:date.value.slice(0,4)}))
async function save(){error.value='';saving.value=true;try{const user=await requireUser();const scheduled=new Date(date.value);if(scheduled<=new Date())throw new Error('Choose a future date.');const result=await supabase.from('future_letters').insert({user_id:user.id,subject:subject.value,body:body.value,scheduled_for:scheduled.toISOString()});if(result.error)throw result.error;subject.value='';body.value='';date.value='';const kept=new Set(letters.value.map(l=>l.id));await load();const added=letters.value.findIndex(l=>!kept.has(l.id));if(added>=0){const item=()=>desk.value?.querySelectorAll('.envelopes>li')[added];void play(item,{opacity:[0,1],x:[-46,0],duration:420});void press(()=>item()?.querySelector('.postmark'))}}catch(e){error.value=(e as Error).message}finally{saving.value=false}}
async function remove(id:string){if(!window.confirm('Delete this letter?'))return;try{const user=await requireUser();const result=await supabase.from('future_letters').delete().eq('id',id).eq('user_id',user.id).is('sent_at',null);if(result.error)throw result.error;await load()}catch(e){error.value=(e as Error).message}}
</script>
<template><div ref="desk" class="letters">
 <header class="letters-head">
  <h1>Letters to tomorrow</h1>
  <p>A few honest words can travel a long way. Write to the person you are still becoming.</p>
 </header>
 <p v-if="error" role="alert" tabindex="-1" class="alert">{{error}}</p>
 <div class="letters-desk">
  <form class="paper" @submit.prevent="save">
   <div class="franking" aria-hidden="true">
    <span class="postmark"><b>{{mark.day||'SOMEDAY'}}</b><i v-if="mark.year">{{mark.year}}</i></span>
    <svg class="stamp" viewBox="0 0 60 72"><path class="stamp-paper" d="M2 2h56v68H2z"/><path class="stamp-sky" d="M7 7h46v58H7z"/><circle class="stamp-sun" cx="38" cy="24" r="8"/><path class="stamp-hill" d="M7 46q12-14 23-4t23-8v31H7z"/><path class="stamp-sea" d="M7 56q12-6 23 0t23 0v9H7z"/></svg>
   </div>
   <label class="subject">A subject for this letter<input v-model="subject" required maxlength="255" placeholder="A note for another day" /></label>
   <label class="body">Dear future me…<textarea v-model="body" required rows="10" placeholder="What do you hope you remember? What would you like to hear?" /></label>
   <div class="posting">
    <label>Deliver it on<input v-model="date" type="datetime-local" required aria-describedby="deliver-help" /></label>
    <button :disabled="saving">{{saving?'Keeping your letter…':'Keep this letter'}}</button>
    <p id="deliver-help">Your letter stays private in your account until its chosen date.</p>
   </div>
  </form>
  <section class="postbox" aria-labelledby="postbox-heading">
   <div class="postbox-head"><h2 id="postbox-heading">The postbox</h2><span v-if="letters.length">{{letters.length}} {{letters.length===1?'letter':'letters'}}</span></div>
   <p v-if="loading" role="status" class="quiet">Looking in the postbox…</p>
   <div v-else-if="!letters.length&&!error" class="empty">
    <svg viewBox="0 0 120 130" aria-hidden="true"><path class="pillar" d="M26 34q0-22 34-22t34 22v84H26z"/><path class="cap" d="M20 34q2-26 40-26t40 26z"/><path class="slot" d="M40 46h40v7H40z"/><path class="plate" d="M44 64h32v24H44z"/><path class="rule" d="M49 71h22M49 76h22M49 81h14"/><path class="cap" d="M20 116h80v8H20z"/></svg>
    <h3>Your postbox is quiet.</h3>
    <p>When you write a letter to yourself, it will be waiting here for its chosen day.</p>
   </div>
   <ul v-else class="envelopes">
    <li v-for="letter in letters" :key="letter.id">
     <article class="envelope">
      <span class="postmark small" aria-hidden="true"><b>{{day(letter.scheduled_for)}}</b><i>{{new Date(letter.scheduled_for).getFullYear()}}</i></span>
      <h3>{{letter.subject}}</h3>
      <p class="address">{{letter.sent_at?'Delivered':'To be delivered'}} <time :datetime="letter.scheduled_for">{{new Date(letter.scheduled_for).toLocaleString('en-PH',{dateStyle:'long',timeStyle:'short'})}}</time></p>
      <details><summary>Read this letter</summary><p>{{letter.body}}</p></details>
      <button v-if="!letter.sent_at" type="button" :aria-label="`Remove ${letter.subject}`" @click="remove(letter.id)">Remove this letter</button>
     </article>
    </li>
   </ul>
  </section>
 </div>
 <p class="delivery-note">Letters are stored in your private Cronevia account. Delivery reminders depend on your account’s notification setup.</p>
</div></template>
<style scoped>
.letters{max-width:1180px;margin:auto;padding:42px 32px 80px;color:#3d322b}
.letters-head{margin-bottom:30px}
.letters-head h1{margin:0 0 8px;font:400 clamp(38px,5vw,58px)/1.05 'IM Fell English',Georgia,serif;color:#1f2a44;text-wrap:balance}
.letters-head p{margin:0;max-width:34em;font:italic 20px/1.45 'Crimson Text',Georgia,serif;color:#493020}
.letters-desk{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(300px,1fr);gap:48px;align-items:start}

/* The sheet: pale blue letter paper with an airmail edge and hand-ruled lines. */
.paper{position:relative;display:grid;gap:22px;padding:38px 36px 30px;color:#1f2a44;background:#f4f7f8;box-shadow:0 1px 0 #c9d3d8,0 14px 26px -18px #2b1f1799;color-scheme:light}
.paper::before{content:'';position:absolute;inset:0 0 auto;height:9px;background:repeating-linear-gradient(-55deg,#a8323f 0 14px,#f4f7f8 14px 24px,#2f4b7c 24px 38px,#f4f7f8 38px 48px)}
.franking{position:absolute;top:26px;right:30px;width:118px;height:78px}
.stamp{position:absolute;right:0;top:0;width:60px;transform:rotate(2deg);filter:drop-shadow(0 1px 1px #2b1f1744)}
.stamp-paper{fill:#fffdf3;stroke:#f4f7f8;stroke-width:4;stroke-dasharray:.1 6;stroke-linecap:round}
.stamp-sky{fill:#e9c98f}.stamp-sun{fill:#a8323f}.stamp-hill{fill:#3f6b52}.stamp-sea{fill:#2f4b7c}
.postmark{position:absolute;left:0;top:4px;z-index:1;display:grid;place-content:center;width:74px;height:74px;border:2px solid #4b4f8f;border-radius:50%;outline:1px solid #4b4f8f;outline-offset:-7px;color:#4b4f8f;text-align:center;transform:rotate(-11deg);opacity:.85;mix-blend-mode:multiply;font:700 11px/1.35 'Courier Prime','Courier New',monospace}
.postmark b,.postmark i{display:block;font:inherit}
.paper label{display:grid;gap:4px;font:600 16px/1.4 'Crimson Text',Georgia,serif;color:#493020}
.subject{padding-right:140px}
.paper input,.paper textarea{width:100%;border:0;border-bottom:1px solid #8ba0ab;background:transparent;color:#1f2a44;border-radius:0}
.subject input{min-height:48px;font:400 25px/1.2 'IM Fell English',Georgia,serif}
.body{gap:8px!important}
.body textarea{padding:0 2px;border:0;resize:vertical;min-height:320px;font:25px/32px Caveat,cursive;background:repeating-linear-gradient(transparent 0 31px,#8ba0ab88 31px 32px) local}
.paper ::placeholder{color:#5d6b75;opacity:1}
.posting{display:grid;grid-template-columns:1fr auto;gap:6px 20px;align-items:end}
.posting input{min-height:46px;font:16px 'Courier Prime','Courier New',monospace}
.posting p{grid-column:1/-1;margin:4px 0 0;font:16px/1.45 'Crimson Text',Georgia,serif;color:#54493f}
.paper button{min-height:48px;padding:0 22px;border-radius:2px;background:#1f2a44;color:#fdfaf5;font:600 17px 'Crimson Text',Georgia,serif;box-shadow:3px 3px 0 #c99a2e;cursor:pointer}
.paper button:hover{background:#2f4b7c}
.paper button:disabled{opacity:.6;cursor:wait}
.paper :is(input,textarea):focus-visible{outline:2px solid #2f4b7c;outline-offset:3px}

.postbox-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:18px;padding-bottom:6px;border-bottom:1px solid #c3ab85}
.postbox-head h2{margin:0;font:400 27px/1.2 'IM Fell English',Georgia,serif;color:#493020}
.postbox-head span,.quiet{font:italic 17px 'Crimson Text',Georgia,serif;color:#71583e}
.envelopes{list-style:none;margin:0;padding:0;display:grid;gap:20px}
.envelope{position:relative;min-height:150px;padding:20px 104px 12px 22px;color:#1f2a44;color-scheme:light;background:#fffdf3;border:1px solid #d7c7b3;box-shadow:0 8px 16px -12px #2b1f1788}
.envelopes li:nth-child(odd) .envelope{transform:rotate(-.5deg)}
.envelopes li:nth-child(even) .envelope{transform:rotate(.4deg)}
.envelope .postmark{left:auto;right:18px;top:16px;width:70px;height:70px}
.envelope h3{margin:0 0 4px;font:400 23px/1.2 'IM Fell English',Georgia,serif;overflow-wrap:anywhere}
.address{margin:0;font:16px/1.4 'Crimson Text',Georgia,serif;color:#54493f}
.envelope details{margin-right:-82px}
.envelope summary,.envelope button{display:inline-flex;align-items:center;min-height:44px;font:600 16px 'Crimson Text',Georgia,serif;color:#7b0323;cursor:pointer;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.envelope summary{list-style:none}.envelope summary::-webkit-details-marker{display:none}
.envelope details p{margin:4px 0 12px;padding-top:12px;border-top:1px solid #d7c7b3;white-space:pre-wrap;overflow-wrap:anywhere;font:22px/1.35 Caveat,cursive}
.letters :is(button,summary):focus-visible{outline:2px solid #2f4b7c;outline-offset:3px}
.empty{padding:12px 0;text-align:center}
.empty svg{width:122px;margin:0 auto 12px;display:block}
.pillar{fill:#a8323f}.cap{fill:#7f2230}.slot{fill:#33161a}.plate{fill:#fffdf3}.rule{stroke:#8a7a62;stroke-width:1.5}
.empty h3{margin:0 0 6px;font:400 25px/1.2 'IM Fell English',Georgia,serif;color:#493020}
.empty p{max-width:21em;margin:auto;font:18px/1.5 'Crimson Text',Georgia,serif;color:#71583e}
.delivery-note{margin:34px 0 0;font:16px/1.5 'Crimson Text',Georgia,serif;color:#71583e}
.alert{margin:0 0 20px;padding:12px 14px;border:1px solid #a8323f;background:#f9e7e3;color:#842e25;font:17px/1.4 'Crimson Text',Georgia,serif}
@media(max-width:860px){
 .letters{padding:28px 18px 56px}.letters-desk{grid-template-columns:1fr;gap:40px}
 .paper{padding:34px 20px 26px}.franking{position:relative;top:auto;right:auto;justify-self:end;margin-bottom:-8px}
 .subject{padding-right:0}.posting{grid-template-columns:1fr}.paper button{width:100%}
}
</style>

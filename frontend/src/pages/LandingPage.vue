<script setup lang="ts">
import {computed} from 'vue'
import {RouterLink} from 'vue-router'
import {useAuthStore} from '@/stores/auth'
import AppNavbar from '@/components/public/PublicNavbar.vue'
import AppFooter from '@/components/public/PublicFooter.vue'
const auth=useAuthStore()
const isAuthenticated=computed(()=>auth.isAuthenticated)
// The postmark is cancelled with today's date, as if the page were posted this morning.
const postmark=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}).toUpperCase()
const tools=[
 {kind:'journal',name:'Write the day down',text:'Journal entries with photographs, a mood, stickers and the paper you choose.'},
 {kind:'planner',name:'Plan the week',text:'A week on two pages, with goals and last week’s unfinished tasks carried over.'},
 {kind:'notes',name:'Keep a card drawer',text:'Index cards and sticky slips for lists and ideas. Pin the ones you need first.'},
 {kind:'trip',name:'Plan a journey',text:'Day-by-day itineraries, places on a map, and a list of what to pack.'},
 {kind:'ledger',name:'Mind the money',text:'A trip ledger that takes each expense off your budget as you go.'},
 {kind:'tracker',name:'Notice your rhythms',text:'Habits, sleep and small rituals, logged on pages you design.'},
 {kind:'letter',name:'Write to your future self',text:'Seal a letter or a time capsule to open on a date you choose.'},
 {kind:'photo',name:'Look back',text:'An archive of moments, a timeline of years, and what happened on this day.'},
] as const
</script>
<template>
 <div class="landing-page">
  <AppNavbar/>
  <main>
   <section class="landing-hero" aria-labelledby="hero-heading">
    <div class="envelope">
     <div class="stamp" aria-hidden="true">
      <svg viewBox="0 0 80 96"><rect width="80" height="96" fill="#dfe8f1"/><circle cx="58" cy="26" r="9" fill="#f6e3a8"/><path d="M0 62 22 38 40 56 56 44 80 62V96H0Z" fill="#3f6b52"/><path d="M0 72Q20 64 40 72T80 70V96H0Z" fill="#2f4b7c"/><path d="M8 80h18M34 84h14M56 80h16" stroke="#dfe8f1" stroke-width="1.5"/></svg>
      <span>One page</span>
     </div>
     <svg class="postmark" viewBox="0 0 220 120" aria-hidden="true">
      <defs><path id="pm-ring" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0"/></defs>
      <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" stroke-width="2.2"/>
      <circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" stroke-width="1.4"/>
      <text font-size="11" fill="currentColor"><textPath href="#pm-ring" textLength="270" lengthAdjust="spacing">CRONEVIA ✦ KEPT WITH CARE ✦</textPath></text>
      <text x="60" y="63.5" text-anchor="middle" font-size="9" fill="currentColor">{{postmark}}</text>
      <path d="M122 34q12-8 24 0t24 0t24 0t24 0M122 52q12-8 24 0t24 0t24 0t24 0M122 70q12-8 24 0t24 0t24 0t24 0M122 88q12-8 24 0t24 0t24 0t24 0" fill="none" stroke="currentColor" stroke-width="2.2"/>
     </svg>
     <div class="hero-copy">
      <h1 id="hero-heading">Your journeys, <br/>written in time.</h1>
      <p class="hero-description">For the places you’ve been, the days that shaped you, and the little things you thought you’d never forget.</p>
      <div class="landing-actions">
       <template v-if="!isAuthenticated"><RouterLink :to="{name:'register'}" class="landing-primary">Start Writing</RouterLink><RouterLink :to="{name:'login'}" class="landing-secondary">Sign In</RouterLink></template>
       <RouterLink v-else :to="{name:'home'}" class="landing-primary">Open your journal</RouterLink>
      </div>
      <p class="hero-handwriting">A life is made of moments. Keep yours close.</p>
     </div>
     <p class="address" aria-hidden="true">To the one who keeps it,<br/>somewhere worth remembering.</p>
    </div>
   </section>

   <section id="features" class="landing-features" aria-labelledby="features-heading">
    <header>
     <h2 id="features-heading">Everything your memories deserve</h2>
     <p>One writing desk for the ordinary Tuesday and the once-in-a-lifetime journey.</p>
    </header>
    <ul class="desk">
     <li v-for="tool in tools" :key="tool.kind" :class="'tool-'+tool.kind">
      <div class="specimen" aria-hidden="true">
       <template v-if="tool.kind==='journal'"><span class="hand">A slow morning by the water.</span><i></i><i></i><i></i></template>
       <template v-else-if="tool.kind==='planner'"><span class="day"><b>Mon</b><em>☑ Post the letters</em><em>☐ Buy stamps</em></span><span class="day"><b>Tue</b><em>☐ Call home</em></span></template>
       <template v-else-if="tool.kind==='notes'"><span class="typed">BOOKS TO BORROW</span><i></i><i></i></template>
       <template v-else-if="tool.kind==='trip'"><span class="tag-hole"></span><span class="typed">BATANES</span><span class="hand">Day 2 · lighthouse</span></template>
       <template v-else-if="tool.kind==='ledger'"><span class="line"><em>Ferry</em><em>42.50</em></span><span class="line"><em>Guesthouse</em><em>80.00</em></span><span class="line sum"><em>Spent</em><em>122.50</em></span></template>
       <template v-else-if="tool.kind==='tracker'"><span class="dots"><b v-for="n in 21" :key="n" :class="{on:[1,2,4,5,6,8,9,12,13,15,16,19,20].includes(n)}"></b></span></template>
       <template v-else-if="tool.kind==='letter'"><span class="flap"></span><span class="seal">C</span></template>
       <template v-else><span class="print"></span><span class="hand">Summer, 2019</span></template>
      </div>
      <h3>{{tool.name}}</h3>
      <p>{{tool.text}}</p>
     </li>
    </ul>
   </section>

   <section class="landing-invitation" aria-labelledby="invitation-heading">
    <div>
     <span class="wax" aria-hidden="true">C</span>
     <h2 id="invitation-heading">Every journey deserves to be remembered.</h2>
     <p>Start with a thought, a photograph, or something small about today.</p>
     <RouterLink :to="{name:isAuthenticated?'home':'register'}" class="landing-primary">{{isAuthenticated?'Continue your story':'Create Free Account'}}</RouterLink>
     <span class="invitation-handwriting">Someday, you’ll be glad you kept it.</span>
    </div>
   </section>
  </main>
  <AppFooter/>
 </div>
</template>
<style scoped>
.landing-page{min-height:100dvh;background:#f5ebdd;color:#1f2a44;background-image:radial-gradient(#785b3312 .7px,transparent .7px);background-size:5px 5px}
.landing-hero{max-width:1180px;margin:auto;padding:36px 16px 40px}

/* The hero is an airmail envelope: striped border, a stamp, and a postmark struck across the headline. */
.envelope{position:relative;isolation:isolate;padding:14px;background:repeating-linear-gradient(-45deg,#7b0323 0 16px,#fdfaf5 16px 24px,#2f4b7c 24px 40px,#fdfaf5 40px 48px);box-shadow:0 18px 30px -18px #3b291b55;color-scheme:light;--theme-light-surface:initial}
.envelope::before{content:'';position:absolute;inset:14px;z-index:-1;background:#efe2c6;background-image:radial-gradient(#8a6a4214 1px,transparent 1.2px);background-size:7px 7px}
.hero-copy{position:relative;padding:128px 18px 34px}
.address{display:none}
.hero-copy h1{position:relative;z-index:1;margin:0 0 22px;font:400 clamp(44px,11vw,104px)/.98 'IM Fell English',Georgia,serif;letter-spacing:-.01em;color:#1f2a44;text-wrap:balance}
.hero-description{max-width:34em;font:19px/1.7 'Crimson Text',Georgia,serif;color:#493020;margin:0 0 26px}
.hero-handwriting{font:24px/1.4 Caveat,cursive;color:#71583e;margin:22px 0 0;transform:rotate(-1.5deg);transform-origin:left}
.landing-actions{display:flex;flex-wrap:wrap;gap:12px}
.landing-primary,.landing-secondary{display:inline-flex;justify-content:center;align-items:center;min-height:50px;padding:12px 26px;border:1px solid #5a0019;border-radius:2px;font:600 18px/1.2 'Crimson Text',Georgia,serif;text-decoration:none}
.landing-primary{background:#7b0323;color:#fdfaf5;box-shadow:2px 3px 0 #2f4b7c}
.landing-primary:hover{background:#5a0019}
.landing-secondary{background:#fdfaf5;color:#7b0323;border-color:#c3ab85}
.landing-secondary:hover{background:#fdf2f3}
.stamp{position:absolute;z-index:2;top:30px;right:30px;width:78px;padding:6px 6px 4px;background:#fdfaf5;transform:rotate(4deg);filter:drop-shadow(1px 2px 1px #3b291b33);--perf:linear-gradient(#000 0 0) center/calc(100% - 8px) calc(100% - 8px) no-repeat,radial-gradient(circle 3px at 4px 4px,transparent 96%,#000) 0 0/8px 8px;-webkit-mask:var(--perf);mask:var(--perf)}
.stamp svg{display:block;width:100%;height:auto}
.stamp span{display:block;text-align:center;font:italic 11px/1.4 'Crimson Text',Georgia,serif;color:#2f4b7c;padding-top:2px}
.postmark{position:absolute;z-index:3;top:30px;right:70px;width:190px;color:#2f4b7c;opacity:.78;transform:rotate(-11deg);font-family:'Courier Prime','Courier New',monospace;mix-blend-mode:multiply;pointer-events:none;animation:strike .55s cubic-bezier(.2,.9,.3,1.3) .35s both}
@keyframes strike{from{opacity:0;transform:rotate(-4deg) scale(1.35)}to{opacity:.78;transform:rotate(-11deg) scale(1)}}

/* The writing desk: each tool is drawn as the paper object it stands for. */
.landing-features{max-width:1180px;margin:auto;padding:46px 16px 70px}
.landing-features>header{max-width:38em;margin:0 0 34px}
.landing-features h2{font:400 clamp(32px,6vw,50px)/1.1 'IM Fell English',Georgia,serif;letter-spacing:0;margin:0 0 12px;color:#493020}
.landing-features header p{font:19px/1.6 'Crimson Text',Georgia,serif;color:#493020;margin:0}
.desk{list-style:none;margin:0;padding:0;display:grid;gap:34px 26px;color-scheme:light}
.desk li{min-width:0}
.desk h3{font:400 23px/1.25 'IM Fell English',Georgia,serif;letter-spacing:0;color:#1f2a44;margin:16px 0 6px}
.desk li>p{font:16px/1.6 'Crimson Text',Georgia,serif;color:#493020;margin:0;max-width:30em}
.specimen{position:relative;height:132px;display:flex;flex-direction:column;justify-content:center;gap:6px;padding:16px 18px;background:#fffdf3;border:1px solid #d7c7b3;box-shadow:0 6px 12px -8px #3b291b40;overflow:hidden}
.specimen i{display:block;height:1px;background:#9fb6d677}
.hand{font:21px/1.2 Caveat,cursive;color:#2f4b7c}
.typed{font:700 13px/1.3 'Courier Prime','Courier New',monospace;letter-spacing:.08em;color:#1f2a44}
.tool-journal .specimen{background-image:linear-gradient(90deg,transparent 30px,#d9a3a088 30px,#d9a3a088 31px,transparent 31px);padding-left:42px;transform:rotate(-1deg)}
.tool-planner .specimen{flex-direction:row;gap:0;padding:0;background:linear-gradient(90deg,#fffdf3 calc(50% - 4px),#e5d4bb 50%,#fffdf3 calc(50% + 4px))}
.tool-planner .day{flex:1;display:flex;flex-direction:column;gap:4px;padding:14px}
.tool-planner b{font:400 17px 'IM Fell English',Georgia,serif;color:#7b0323}
.tool-planner em{font:15px/1.3 'Crimson Text',Georgia,serif;font-style:normal;color:#2f3a4f;border-bottom:1px solid #c9b99a66}
.tool-notes .specimen{justify-content:flex-start;padding-top:18px;background-image:linear-gradient(transparent 40px,#c7505077 40px,#c7505077 42px,transparent 42px);transform:rotate(1.2deg)}
.tool-notes .specimen i{margin-top:18px}
.tool-trip .specimen{width:min(100%,250px);background:#f6e3a8;border-color:#c99a2e;clip-path:polygon(16% 0,100% 0,100% 100%,16% 100%,0 50%);padding-left:56px;transform:rotate(-2deg)}
.tag-hole{position:absolute;left:24px;top:calc(50% - 8px);width:16px;height:16px;border-radius:50%;background:#f5ebdd;box-shadow:inset 0 0 0 3px #c99a2e}
.tool-ledger .specimen{background:#f4f7ee;border-color:#b9c9b0;gap:0}
.tool-ledger .line{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #3f6b5244;font:16px 'Crimson Text',Georgia,serif;color:#1f2a44}
.tool-ledger .line em{font-style:normal;font-variant-numeric:tabular-nums}
.tool-ledger .sum{border-bottom:3px double #1f2a44;font-weight:600;color:#3f6b52}
.tool-tracker .specimen{align-items:center}
.dots{display:grid;grid-template-columns:repeat(7,16px);gap:8px}
.dots b{width:16px;height:16px;border-radius:50%;border:1.5px solid #3f6b52}
.dots b.on{background:#3f6b52}
.tool-letter .specimen{background:#efe2c6;align-items:center;transform:rotate(1deg)}
.flap{position:absolute;inset:0 0 auto;height:66px;background:#e5d4bb;clip-path:polygon(0 0,100% 0,50% 100%)}
.seal{position:relative;z-index:1;display:grid;place-items:center;width:46px;height:46px;margin-top:6px;border-radius:47% 53% 50% 50%;background:radial-gradient(circle at 38% 35%,#a8323f,#7b0323 62%);color:#f2c9b8;font:italic 24px 'IM Fell English',Georgia,serif;box-shadow:0 0 0 4px #7b032344}
.tool-photo .specimen{align-items:center;background:#fdfaf5;width:min(100%,220px);padding:12px 12px 8px;transform:rotate(-2.5deg)}
.print{display:block;width:100%;flex:1;background:linear-gradient(180deg,#dfe8f1 0 55%,#2f4b7c 55% 70%,#c9b99a 70%)}

.landing-invitation{border-top:3px double #c3ab85;background:#eee1ca;padding:56px 16px 64px}
.landing-invitation>div{max-width:620px;margin:auto;text-align:center}
.wax{display:inline-grid;place-items:center;width:64px;height:64px;margin-bottom:16px;border-radius:46% 54% 51% 49%;background:radial-gradient(circle at 38% 35%,#a8323f,#7b0323 62%);color:#f2c9b8;font:italic 32px 'IM Fell English',Georgia,serif;box-shadow:0 0 0 6px #7b032333,2px 4px 6px #3b291b40;transform:rotate(-8deg)}
.landing-invitation h2{font:400 clamp(32px,6vw,48px)/1.15 'IM Fell English',Georgia,serif;letter-spacing:0;color:#493020;margin:0 0 14px;text-wrap:balance}
.landing-invitation p{font:19px/1.6 'Crimson Text',Georgia,serif;color:#493020;margin:0 0 26px}
.invitation-handwriting{display:block;font:24px/1.5 Caveat,cursive;color:#71583e;margin-top:22px}
.landing-page a:focus-visible{outline:2px solid #2f4b7c;outline-offset:4px}

@media(min-width:600px){
 .landing-hero{padding:48px 28px 52px}
 .envelope{padding:18px}.envelope::before{inset:18px}
 .hero-copy{padding:70px 48px 46px}
 .hero-copy h1{max-width:7.5em}
 .stamp{top:38px;right:40px;width:96px}
 .postmark{top:44px;right:100px;width:250px}
 .desk{grid-template-columns:repeat(2,minmax(0,1fr))}
 .landing-features{padding:56px 28px 80px}
}
@media(min-width:980px){
 .hero-copy{padding:84px 64px 56px;max-width:900px}
 .hero-copy h1{max-width:9.5em}
 .address{display:block;position:absolute;right:72px;bottom:70px;margin:0;padding:0 0 0 18px;border-left:1px solid #c3ab85;font:27px/1.5 Caveat,cursive;color:#2f4b7c;transform:rotate(-2deg)}
 .stamp{top:46px;right:52px;width:112px}
 .postmark{top:110px;right:150px;width:320px}
 .desk{grid-template-columns:repeat(4,minmax(0,1fr));gap:44px 30px}
}
@media(min-width:980px) and (max-width:1279px){.postmark{top:150px;right:84px;width:250px}}
@media(max-width:380px){.hero-copy{padding:112px 10px 26px}.landing-actions>a{width:100%}.postmark{width:160px;right:56px}.stamp{width:64px;right:22px;top:24px}}
@media(prefers-reduced-motion:reduce){.postmark{animation:none}}
</style>

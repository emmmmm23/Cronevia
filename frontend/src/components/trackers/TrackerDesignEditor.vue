<script setup lang="ts">
import { cloneTracker } from '@/types/trackers'
import { computed, ref, useId, watch } from 'vue'
import { fetchBuiltinAssets } from '@/services/sticker.service'
import { trackerAssetUrl, trackerError, uploadTrackerImage } from '@/services/trackers.service'
import TrackerPaper from './TrackerPaper.vue'
import { defaultDesign, type TrackerDesign, type TrackerDecoration } from '@/types/trackers'
const props=defineProps<{modelValue:TrackerDesign}>()
const emit=defineEmits<{'update:modelValue':[TrackerDesign];busy:[boolean]}>()
const draft=ref<TrackerDesign>(cloneTracker(props.modelValue||defaultDesign()))
const selectedId=ref(''),error=ref(''),busy=ref(false)
const uid=useId()
const papers=[{id:'grid',label:'Graph paper'},{id:'dot',label:'Dotted'},{id:'lined',label:'Lined'},{id:'blank',label:'Blank'}] as const
const fonts=[{id:'hand',label:'Handwritten'},{id:'serif',label:'Bookish serif'},{id:'sans',label:'Simple sans'}] as const
const paperColors=[['#fffdf3','Cream'],['#ffffff','White'],['#fbefc8','Butter'],['#fde5ea','Pink'],['#e3f1e6','Mint'],['#e1ecf7','Sky'],['#efe6f6','Lilac']]
const inkColors=[['#558267','Sage'],['#2f3a7a','Indigo'],['#4f7cac','Sky blue'],['#b8862e','Ochre'],['#c2412d','Tomato'],['#9b3f6b','Berry'],['#2b2b2b','Pencil']]
const same=(a:string,b:string)=>a?.toLowerCase()===b.toLowerCase()
function pick(key:'color'|'accent',value:string){draft.value[key]=value;commit()}
const library=ref<Awaited<ReturnType<typeof fetchBuiltinAssets>>>([])
const history=ref<TrackerDesign[]>([cloneTracker(draft.value)]),cursor=ref(0)
const selected=computed(()=>draft.value.decorations.find(d=>d.id===selectedId.value))
const pendingFile=ref<File|null>(null),pendingKind=ref<'background'|'sticker'>('sticker')
fetchBuiltinAssets().then(items=>library.value=items).catch(()=>{})
watch(()=>props.modelValue,value=>{if(JSON.stringify(value)!==JSON.stringify(draft.value)){draft.value=cloneTracker(value);history.value=[cloneTracker(value)];cursor.value=0}},{deep:true})
function publish(){emit('update:modelValue',cloneTracker(draft.value))}
function commit(){
 if(JSON.stringify(history.value[cursor.value])!==JSON.stringify(draft.value)){history.value=history.value.slice(0,cursor.value+1);history.value.push(cloneTracker(draft.value));if(history.value.length>40)history.value.shift();cursor.value=history.value.length-1}
 publish()
}
function undo(delta:number){cursor.value=Math.max(0,Math.min(history.value.length-1,cursor.value+delta));draft.value=cloneTracker(history.value[cursor.value]);publish()}
function add(asset='',text=''){
 if(draft.value.decorations.length>=50){error.value='Use up to 50 decorations.';return}
 const d:TrackerDecoration={id:crypto.randomUUID(),x:.85,y:.18,width:.15,space:'page',rotation:-8,z:draft.value.decorations.length,locked:false,asset,text}
 draft.value.decorations.push(d);selectedId.value=d.id;commit()
}
function change(){commit()}
function remove(){draft.value.decorations=draft.value.decorations.filter(d=>d.id!==selectedId.value);selectedId.value='';commit()}
function layer(delta:number){if(selected.value){selected.value.z=Math.max(0,Math.min(1000,selected.value.z+delta));commit()}}
async function upload(kind:'background'|'sticker',event?:Event){
 const file=event?(event.target as HTMLInputElement).files?.[0]:pendingFile.value
 if(!file)return
 pendingFile.value=file;pendingKind.value=kind;busy.value=true;emit('busy',true);error.value=''
 try{const path=await uploadTrackerImage(file);await trackerAssetUrl(path);if(kind==='background')draft.value.background=path;else add(path);commit();pendingFile.value=null}
 catch(e){error.value=trackerError(e)}finally{busy.value=false;emit('busy',false)}
}
</script>
<template><div class="design-editor">
 <div class="studio-preview">
  <div class="studio-bar"><p class="form-help">Drag a sticker to move it. Use its round handles to resize or rotate. Arrow keys work too; hold Shift for larger moves.</p><div class="design-history"><button type="button" :disabled="!cursor" @click="undo(-1)">↶ Undo</button><button type="button" :disabled="cursor===history.length-1" @click="undo(1)">↷ Redo</button></div></div>
  <TrackerPaper class="design-canvas" :design="draft" title="YOUR LITTLE RHYTHMS" editable v-model:selected-id="selectedId" @update:decorations="draft.decorations=$event" @commit="commit"><div class="design-page-placeholder" aria-hidden="true"><p>Your whole page, ready for little details.</p><div v-for="row in 8" :key="row"></div></div></TrackerPaper>
  <div class="sticker-tray"><p class="studio-title" aria-hidden="true">Stickers</p><div class="design-stickers"><button v-for="item in library" :key="item.id" type="button" :aria-label="'Add '+item.category+' sticker'" @click="add(item.url)"><img :src="item.url" alt="" /></button><button v-for="glyph in ['✦','☾','♡','☘','✿']" :key="glyph" type="button" :aria-label="'Add '+glyph" @click="add('',glyph)">{{glyph}}</button></div></div>
  <fieldset v-if="selected" class="decoration-controls"><legend>Selected decoration</legend><p class="form-help">{{selected.locked?'Unlock this sticker to arrange it.':'Drag the sticker or its handles on the paper above.'}}</p><label class="lock-toggle"><input v-model="selected.locked" type="checkbox" @change="change" /> Lock position</label><div><button type="button" @click="layer(-1)">Send back</button><button type="button" @click="layer(1)">Bring forward</button><button type="button" class="remove-key" @click="remove">Remove sticker</button></div></fieldset>
 </div>
 <div class="studio-controls">
  <div class="design-controls"><fieldset class="tile-picker"><legend>Paper</legend><div class="tiles paper-tiles"><label v-for="item in papers" :key="item.id" class="tile" :class="{on:draft.paper===item.id}"><input v-model="draft.paper" class="tile-input" type="radio" :name="uid+'-paper'" :value="item.id" @change="change" /><span class="tile-art" :class="'art-'+item.id" :style="{backgroundColor:draft.color}" aria-hidden="true"></span><span class="tile-name">{{item.label}}</span></label></div></fieldset>
  <fieldset class="tile-picker"><legend>Lettering</legend><div class="tiles font-tiles"><label v-for="item in fonts" :key="item.id" class="tile" :class="{on:draft.font===item.id}"><input v-model="draft.font" class="tile-input" type="radio" :name="uid+'-font'" :value="item.id" @change="change" /><span class="tile-art" :class="'type-'+item.id" :style="{color:draft.accent}" aria-hidden="true">Aa</span><span class="tile-name">{{item.label}}</span></label></div></fieldset>
  <div class="chip-picker"><p class="studio-title" aria-hidden="true">Paper color</p><div class="chips" role="group" aria-label="Paper shades"><button v-for="[value,name] in paperColors" :key="value" type="button" class="chip" :style="{background:value}" :aria-label="name+' paper'" :aria-pressed="same(draft.color,value)" @click="pick('color',value)"></button><label class="chip chip-custom" :class="{on:!paperColors.some(([v])=>same(draft.color,v))}" :style="{'--current':draft.color}"><span class="chip-label">Paper color</span><input v-model="draft.color" type="color" @change="change" /></label></div></div>
  <div class="chip-picker"><p class="studio-title" aria-hidden="true">Ink color</p><div class="chips" role="group" aria-label="Ink shades"><button v-for="[value,name] in inkColors" :key="value" type="button" class="chip" :style="{background:value}" :aria-label="name+' ink'" :aria-pressed="same(draft.accent,value)" @click="pick('accent',value)"></button><label class="chip chip-custom" :class="{on:!inkColors.some(([v])=>same(draft.accent,v))}" :style="{'--current':draft.accent}"><span class="chip-label">Ink color</span><input v-model="draft.accent" type="color" @change="change" /></label></div></div>
  </div>
  <label class="heading-field">Decorative heading<input v-model="draft.heading" maxlength="150" placeholder="Leave blank to use the tracker name" @change="change" /></label>
  <div class="design-uploads"><label class="file-button"><span class="file-icon" aria-hidden="true"></span>Upload sticker<input type="file" accept="image/png,image/webp,image/jpeg,image/gif" :disabled="busy" @change="upload('sticker',$event)" /></label><label class="file-button"><span class="file-icon bg" aria-hidden="true"></span>Upload background<input type="file" accept="image/png,image/webp,image/jpeg,image/gif" :disabled="busy" @change="upload('background',$event)" /></label><button v-if="draft.background" type="button" class="remove-key" @click="draft.background=null;commit()">Remove background</button></div>
  <p v-if="busy" role="status" class="studio-status">Keeping your image…</p><p v-if="error" role="alert" class="studio-error">{{error}} <button v-if="pendingFile" type="button" @click="upload(pendingKind)">Retry upload</button></p>
 </div>
</div></template>
<style scoped>
/* A small design studio: live page on one side, tactile pickers on the other.
   Paper objects keep their own colors in every theme. */
.design-editor{--ink:#1d2340;--face:#fffaf0;--hi:#ffcc33;display:grid;gap:22px;color-scheme:light;--theme-light-surface:initial;color:#1d2340}
.design-editor .studio-preview,.design-editor .studio-controls{display:grid;gap:18px;min-width:0;align-content:start}
.design-editor .studio-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.design-editor .studio-bar .form-help{flex:1 1 220px;margin:0}
.design-editor .form-help{font-size:14px;line-height:1.55;color:#4a3b2c}
.design-editor .studio-title,.design-editor .tile-picker legend,.design-editor .heading-field{margin:0 0 10px;padding:0;font:800 19px/1.1 'Big Shoulders Display',Inter,sans-serif;letter-spacing:.02em;color:#1d2340}
.design-editor .design-controls{display:grid;gap:18px;min-width:0}
.design-editor .tile-picker{margin:0;padding:0;border:0;min-width:0}

/* Keys */
.design-editor .design-history{display:flex;gap:8px}
.design-editor .design-history button,.design-editor .decoration-controls button,.design-editor .design-uploads .file-button,.design-editor .design-uploads button,.design-editor .studio-error button{
 display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:8px 16px;
 border:2px solid #1d2340;border-radius:14px;background:#fffaf0;color:#1d2340;font:700 15px Inter,sans-serif;cursor:pointer;
 box-shadow:0 4px 0 #1d2340;transition:transform .09s ease,box-shadow .09s ease,background-color .15s}
.design-editor .design-history button:hover:not(:disabled),.design-editor .decoration-controls button:hover,.design-editor .design-uploads .file-button:hover,.design-editor .design-uploads button:hover{background:#fff0c2}
.design-editor .design-history button:active:not(:disabled),.design-editor .decoration-controls button:active,.design-editor .design-uploads .file-button:active,.design-editor .design-uploads button:active{transform:translateY(4px);box-shadow:0 0 0 #1d2340}
.design-editor .design-history button:disabled{opacity:.4;cursor:not-allowed;box-shadow:0 2px 0 #1d2340}
.design-editor .design-uploads .remove-key,.design-editor .decoration-controls .remove-key{color:#b0361d}

/* Live page */
.design-canvas{overflow:visible;border-radius:6px;box-shadow:0 0 0 2px #1d2340,0 8px 0 0 #1d234026}
.design-canvas :deep(.paper-heading){margin-inline:18px;min-height:150px}
.design-canvas :deep(.paper-content){display:block}
.design-page-placeholder{height:300px;display:grid;grid-template-rows:40px repeat(8,1fr)}
.design-page-placeholder p{font:18px Caveat,cursive;color:#8a7a5e;text-align:center}
.design-page-placeholder>div{border-bottom:1px solid #c8c7ac66}

/* Sticker tray: a drawer of tokens */
.design-editor .sticker-tray{padding:14px;border-radius:18px;background:#1f5f57;box-shadow:inset 0 3px 0 #123b36}
.design-editor .sticker-tray .studio-title{color:#fff6df}
.design-editor .design-stickers{display:flex;gap:10px;flex-wrap:wrap}
.design-editor .design-stickers button{display:grid;place-items:center;width:54px;height:54px;padding:6px;border:2px solid #1d2340;border-radius:16px;background:#fffaf0;color:#1d2340;font-size:26px;cursor:pointer;box-shadow:0 4px 0 #0f2a26;transition:transform .12s ease,box-shadow .12s ease}
.design-editor .design-stickers button:hover{transform:translateY(-2px) rotate(-4deg);box-shadow:0 6px 0 #0f2a26}
.design-editor .design-stickers button:active{transform:translateY(4px);box-shadow:0 0 0 #0f2a26}
.design-editor .design-stickers img{width:36px;height:36px;object-fit:contain}

/* Picture tiles for paper and lettering */
.design-editor .tiles{display:grid;gap:10px}
.design-editor .paper-tiles{grid-template-columns:repeat(4,minmax(0,1fr))}
.design-editor .font-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}
.design-editor .tiles .tile{position:relative;display:grid;gap:7px;justify-items:center;padding:8px 6px 10px;border:2px solid #1d2340;border-radius:16px;background:#fffaf0;cursor:pointer;box-shadow:0 4px 0 #1d2340;font:600 13px/1.2 Inter,sans-serif;color:#1d2340;text-align:center;transition:transform .09s ease,box-shadow .09s ease,background-color .15s}
.design-editor .tiles .tile:hover{background:#fff0c2}
.design-editor .tiles .tile:active{transform:translateY(4px);box-shadow:0 0 0 #1d2340}
.design-editor .tiles .tile.on{background:#ffcc33;transform:translateY(3px);box-shadow:0 1px 0 #1d2340}
.design-editor .tiles .tile.on::after{content:"";position:absolute;top:-9px;right:-9px;width:24px;height:24px;border:2px solid #1d2340;border-radius:999px;background:#1f5f57 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fffaf0' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/15px no-repeat}
.design-editor .tiles .tile:has(.tile-input:focus-visible){outline:3px solid #2f6fe0;outline-offset:4px}
.design-editor .tile-input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.design-editor .tile-art{display:grid;place-items:center;width:100%;aspect-ratio:4/3;border-radius:10px;border:1.5px solid #1d234033}
.design-editor .art-grid{background-image:linear-gradient(#7f8fa066 1px,transparent 1px),linear-gradient(90deg,#7f8fa066 1px,transparent 1px);background-size:9px 9px}
.design-editor .art-dot{background-image:radial-gradient(#6b6f5a 1.2px,transparent 1.6px);background-size:9px 9px}
.design-editor .art-lined{background-image:linear-gradient(transparent 8px,#7f8fa077 8px 9px,transparent 9px);background-size:100% 10px}
.design-editor .font-tiles .tile-art{background:#fffef8;font-size:30px;line-height:1}
.design-editor .type-hand{font-family:Caveat,cursive;font-size:36px!important}
.design-editor .type-serif{font-family:'Playfair Display',Georgia,serif}
.design-editor .type-sans{font-family:Inter,sans-serif;font-weight:600}
.design-editor .tile-name{overflow-wrap:anywhere}

/* Color chips */
.design-editor .chips{display:flex;flex-wrap:wrap;gap:8px}
.design-editor .chips .chip{position:relative;flex-shrink:0;width:40px;height:40px;padding:0;border:2px solid #1d2340;border-radius:999px;cursor:pointer;box-shadow:0 3px 0 #1d2340;transition:transform .09s ease,box-shadow .09s ease}
.design-editor .chips .chip:hover{transform:translateY(-2px);box-shadow:0 5px 0 #1d2340}
.design-editor .chips .chip[aria-pressed=true],.design-editor .chips .chip-custom.on{box-shadow:0 0 0 3px #fffaf0,0 0 0 6px #1d2340;transform:none}
.design-editor .chips .chip[aria-pressed=true]::after{content:"";position:absolute;inset:0;border-radius:999px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231d2340' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/20px no-repeat;filter:drop-shadow(0 0 2px #fffaf0) drop-shadow(0 0 1px #fffaf0)}
.design-editor .chips .chip:focus-visible,.design-editor .chips .chip-custom:focus-within{outline:3px solid #2f6fe0;outline-offset:5px}
.design-editor .chips .chip-custom{display:block;background:conic-gradient(#e4572e,#ffcc33,#7fc8a9,#4f7cac,#9b3f6b,#e4572e)}
.design-editor .chips .chip-custom::before{content:"";position:absolute;inset:8px;border-radius:999px;background:var(--current);border:2px solid #fffaf0}
.design-editor .chips .chip-custom input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;padding:0;border:0}
.design-editor .chip-label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* Heading and uploads */
.design-editor .studio-controls label.heading-field{display:grid;gap:10px;font:800 19px/1.1 'Big Shoulders Display',Inter,sans-serif;letter-spacing:.02em;color:#1d2340}
.design-editor .heading-field input{width:100%;min-height:50px;padding:11px 14px;border:2px solid #1d2340;border-radius:14px;background:#fffaf0;color:#1d2340;font:500 16px Inter,sans-serif;box-shadow:inset 0 3px 0 #1d23400f}
.design-editor .heading-field input:focus-visible{outline:3px solid #2f6fe0;outline-offset:3px}
.design-editor .design-uploads{display:flex;flex-wrap:wrap;gap:10px}
.design-editor .file-button{position:relative;overflow:hidden}
.design-editor .file-button input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
.design-editor .file-button:focus-within{outline:3px solid #2f6fe0;outline-offset:3px}
.design-editor .file-icon{width:18px;height:18px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 16V4M7 9l5-5 5 5'/%3E%3Cpath d='M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 16V4M7 9l5-5 5 5'/%3E%3Cpath d='M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3'/%3E%3C/svg%3E") center/contain no-repeat}
.design-editor .studio-status{margin:0;font:600 14px Inter,sans-serif;color:#1f5f57}
.design-editor .studio-error{margin:0;padding:12px 14px;border:2px solid #c2412d;border-radius:14px;background:#fbe4dc;color:#8a2a1a;font-size:14px}

/* Selected sticker */
.design-editor .decoration-controls{display:grid;gap:10px;margin:0;padding:14px;border:2px dashed #1d234066;border-radius:16px;background:#fbf3df}
.design-editor .decoration-controls legend{padding:0 6px;font:800 18px 'Big Shoulders Display',Inter,sans-serif;color:#1d2340}
.design-editor .decoration-controls>div{display:flex;flex-wrap:wrap;gap:8px}
.design-editor .lock-toggle{display:flex;align-items:center;gap:10px;font:600 15px Inter,sans-serif;color:#1d2340}
.design-editor .lock-toggle input{width:22px;height:22px;accent-color:#1f5f57}

@media(max-width:959px){
 /* Small screens: page preview, then the pickers, then the sticker drawer */
 .design-editor .studio-preview,.design-editor .studio-controls{display:contents}
 .design-editor .studio-bar{order:1}.design-canvas{order:2}.design-editor .studio-controls>*{order:3}.design-editor .sticker-tray{order:4}.design-editor .decoration-controls{order:5}
 .design-page-placeholder{height:150px}
}
@media(max-width:480px){
 .design-editor .paper-tiles{gap:8px}
 .design-editor .tiles .tile{padding:6px 4px 8px;font-size:12px;border-radius:14px}
 .design-editor .font-tiles .tile-art{font-size:26px}
}
@media(prefers-reduced-motion:reduce){.design-editor *{transition:none!important}}
</style>

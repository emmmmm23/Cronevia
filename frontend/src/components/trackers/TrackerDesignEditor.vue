<script setup lang="ts">
import { cloneTracker } from '@/types/trackers'
import { computed, ref, useId, watch } from 'vue'
import { fetchBuiltinAssets } from '@/services/sticker.service'
import { trackerAssetUrl, trackerError, uploadTrackerImage } from '@/services/trackers.service'
import TrackerPaper from './TrackerPaper.vue'
import { trackerStickerSets } from './tracker-stickers'
import { defaultDesign, type TrackerDesign, type TrackerDecoration } from '@/types/trackers'
const props=defineProps<{modelValue:TrackerDesign;title?:string}>()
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
// Illustrated keepsakes first; the plain shapes and tape follow.
Promise.all([fetchBuiltinAssets(true),fetchBuiltinAssets()]).then(([all,plain])=>{const basic=new Set(plain.map(a=>a.id));library.value=[...all.filter(a=>!basic.has(a.id)),...plain]}).catch(()=>{})
const stickerSet=ref('rituals')
const stickerSets=computed(()=>[...trackerStickerSets,{id:'keepsakes',label:'Keepsakes',items:library.value.map(a=>({id:a.id,name:a.name,url:a.url}))}].filter(set=>set.items.length))
const shownStickers=computed(()=>stickerSets.value.find(set=>set.id===stickerSet.value)?.items||[])
const marks=['✦','☾','♡','☘','✿']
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
  <TrackerPaper class="design-canvas" :design="draft" :title="title || 'Preview'" editable v-model:selected-id="selectedId" @update:decorations="draft.decorations=$event" @commit="commit"><div class="design-page-placeholder" aria-hidden="true"><p>Your whole page, ready for little details.</p><div v-for="row in 8" :key="row"></div></div></TrackerPaper>
  <div class="sticker-tray"><div class="tray-head"><p class="studio-title" aria-hidden="true">Stickers</p><div class="tray-sets" role="group" aria-label="Sticker sets"><button v-for="set in stickerSets" :key="set.id" type="button" :aria-pressed="stickerSet===set.id" @click="stickerSet=set.id">{{set.label}}</button></div></div><div class="sticker-sheet"><button v-for="item in shownStickers" :key="item.id" type="button" class="sheet-sticker" :aria-label="'Add '+item.name+' sticker'" :title="item.name" @click="add(item.url)"><img :src="item.url" alt="" loading="lazy" /></button></div><div class="little-marks"><span aria-hidden="true">Little marks</span><button v-for="glyph in marks" :key="glyph" type="button" :aria-label="'Add '+glyph" @click="add('',glyph)">{{glyph}}</button></div></div>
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
/* A small design studio in fine-stationery style: the live page on one
   side, quiet picture tiles and colour chips on the other. Paper objects
   keep their own colors in every theme. */
.design-editor{display:grid;gap:24px;color-scheme:light;--theme-light-surface:initial;color:#1f2a44}
.design-editor .studio-preview,.design-editor .studio-controls,.design-editor .design-controls{display:grid;gap:20px;min-width:0;align-content:start}
.design-editor .studio-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.design-editor .studio-bar .form-help{flex:1 1 220px;margin:0}
.design-editor .form-help{font-size:14px;line-height:1.55;color:#5b4834}
.design-editor .studio-title,.design-editor .tile-picker legend,.design-editor .studio-controls label.heading-field{margin:0 0 10px;padding:0;font:400 19px/1.2 'IM Fell English',Georgia,serif;color:#1f2a44}
.design-editor .tile-picker{margin:0;padding:0;border:0;min-width:0}

/* Buttons */
.design-editor .design-history{display:flex;gap:6px}
.design-editor .design-history button,.design-editor .decoration-controls button,.design-editor .design-uploads .file-button,.design-editor .design-uploads button,.design-editor .studio-error button{
 display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px 14px;
 border:1px solid #bfa97c;border-radius:10px;background:#fbf6ea;color:#1f2a44;font:600 14px Inter,sans-serif;cursor:pointer;
 box-shadow:inset 0 -2px 0 #ecdfc3;transition:background-color .18s,border-color .18s}
.design-editor .design-history button:hover:not(:disabled),.design-editor .decoration-controls button:hover,.design-editor .design-uploads .file-button:hover,.design-editor .design-uploads button:hover{border-color:#8f7749;background:#fffaf0}
.design-editor .design-history button:disabled{opacity:.45;cursor:not-allowed}
.design-editor :is(.design-history,.decoration-controls,.design-uploads,.studio-error) button:focus-visible{outline:2px solid #1f2a44;outline-offset:3px}
.design-editor .remove-key{color:#9a2f22!important}

/* Live page */
.design-canvas{overflow:visible;border-radius:4px;box-shadow:0 0 0 1px #d9c9a6,0 18px 30px -22px #3b291b99}
.design-canvas :deep(.paper-heading){margin-inline:18px;min-height:150px}
.design-canvas :deep(.paper-content){display:block}
.design-page-placeholder{height:300px;display:grid;grid-template-rows:40px repeat(8,1fr)}
.design-page-placeholder p{font:18px Caveat,cursive;color:#8a7a5e;text-align:center}
.design-page-placeholder>div{border-bottom:1px solid #c8c7ac66}

/* Sticker drawer: a kiss-cut sticker sheet with a few sets to flip between */
.design-editor .sticker-tray{display:grid;gap:12px;padding:14px;border:1px solid #d9c9a6;border-radius:14px;background:#f1e6cf;box-shadow:inset 0 1px 3px #6b532a26}
.design-editor .tray-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.design-editor .tray-head .studio-title{margin:0}
.design-editor .tray-sets{display:flex;flex-wrap:wrap;gap:4px;padding:3px;border:1px solid #d9c9a6;border-radius:999px;background:#fbf6ea}
.design-editor .tray-sets button{min-height:36px;padding:6px 12px;border-radius:999px;font:600 13px Inter,sans-serif;color:#5b4834;cursor:pointer;transition:background-color .18s,color .18s}
.design-editor .tray-sets button:hover{color:#1f2a44}
.design-editor .tray-sets button[aria-pressed=true]{background:#1f2a44;color:#f7efdc}
.design-editor .tray-sets button:focus-visible{outline:2px solid #1f2a44;outline-offset:2px}
.design-editor .sticker-sheet{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:6px;padding:12px;border-radius:10px;background:#fffcf5;background-image:radial-gradient(#c9b48a40 1px,transparent 1px);background-size:14px 14px;box-shadow:0 1px 0 #d9c9a6,0 10px 18px -14px #3b291b88}
.design-editor .sheet-sticker{position:relative;display:grid;place-items:center;aspect-ratio:1;padding:6px;border:1px dashed transparent;border-radius:16px;background:none;cursor:pointer;transition:transform .2s cubic-bezier(.3,1.4,.5,1),border-color .2s}
.design-editor .sheet-sticker:nth-child(3n+1){rotate:-3deg}
.design-editor .sheet-sticker:nth-child(3n+2){rotate:2deg}
.design-editor .sheet-sticker:nth-child(4n){rotate:-1deg}
.design-editor .sheet-sticker img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 1px 0 #3b291b14);transition:filter .2s}
.design-editor .sheet-sticker:hover{transform:translateY(-4px) scale(1.08);border-color:#c9b48a}
.design-editor .sheet-sticker:hover img{filter:drop-shadow(0 8px 8px #3b291b40)}
.design-editor .sheet-sticker:active{transform:scale(.96)}
.design-editor .sheet-sticker:focus-visible{outline:2px solid #1f2a44;outline-offset:2px}
.design-editor .little-marks{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.design-editor .little-marks span{margin-right:4px;font:500 13px Inter,sans-serif;color:#5b4834}
.design-editor .little-marks button{display:grid;place-items:center;width:44px;height:44px;border:1px solid #d9c9a6;border-radius:999px;background:radial-gradient(circle at 35% 30%,#fffcf5,#f3e6c6);color:#8a6418;font-size:21px;cursor:pointer;box-shadow:0 1px 0 #d9c9a6;transition:transform .15s,border-color .15s}
.design-editor .little-marks button:hover{transform:translateY(-2px);border-color:#a8802f}
.design-editor .little-marks button:focus-visible{outline:2px solid #1f2a44;outline-offset:2px}

@media(max-width:559px){.design-editor .tray-sets{display:grid;grid-template-columns:1fr 1fr;width:100%;border-radius:14px}.design-editor .tray-sets button{border-radius:10px}.design-editor .little-marks span{flex-basis:100%}}

/* Picture tiles */
.design-editor .tiles{display:grid;gap:10px}
.design-editor .paper-tiles{grid-template-columns:repeat(4,minmax(0,1fr))}
.design-editor .font-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}
.design-editor .tiles .tile{position:relative;display:grid;gap:7px;justify-items:center;padding:6px 6px 9px;border:1px solid #d9c9a6;border-radius:12px;background:#fbf6ea;cursor:pointer;font:500 13px/1.2 Inter,sans-serif;color:#4a3b2c;text-align:center;transition:border-color .18s,box-shadow .18s,background-color .18s}
.design-editor .tiles .tile:hover{border-color:#9c8656;background:#fffaf0}
.design-editor .tiles .tile.on{border-color:#1f2a44;background:#fffcf5;color:#1f2a44;font-weight:600;box-shadow:inset 0 0 0 1px #1f2a44}
.design-editor .tiles .tile.on::after{content:"";position:absolute;top:-7px;right:-7px;width:20px;height:20px;border-radius:999px;background:#1f2a44 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23f7efdc' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/12px no-repeat;box-shadow:0 0 0 2px #f7f0e1}
.design-editor .tiles .tile:has(.tile-input:focus-visible){outline:2px solid #1f2a44;outline-offset:3px}
.design-editor .tile-input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.design-editor .tile-art{display:grid;place-items:center;width:100%;aspect-ratio:4/3;border-radius:7px;border:1px solid #1f2a441f}
.design-editor .art-grid{background-image:linear-gradient(#7f8fa055 1px,transparent 1px),linear-gradient(90deg,#7f8fa055 1px,transparent 1px);background-size:9px 9px}
.design-editor .art-dot{background-image:radial-gradient(#6b6f5a 1px,transparent 1.5px);background-size:9px 9px}
.design-editor .art-lined{background-image:linear-gradient(transparent 8px,#7f8fa066 8px 9px,transparent 9px);background-size:100% 10px}
.design-editor .font-tiles .tile-art{background:#fffef8;font-size:28px;line-height:1}
.design-editor .type-hand{font-family:Caveat,cursive;font-size:34px!important}
.design-editor .type-serif{font-family:'Playfair Display',Georgia,serif}
.design-editor .type-sans{font-family:Inter,sans-serif;font-weight:600}
.design-editor .tile-name{overflow-wrap:anywhere}

/* Colour chips */
.design-editor .chips{display:flex;flex-wrap:wrap;gap:8px}
.design-editor .chips .chip{position:relative;flex-shrink:0;width:38px;height:38px;padding:0;border:1px solid #1f2a4440;border-radius:999px;cursor:pointer;box-shadow:inset 0 1px 2px #0000001a;transition:box-shadow .18s ease}
.design-editor .chips .chip:hover{box-shadow:0 0 0 3px #f7f0e1,0 0 0 4px #9c8656}
.design-editor .chips .chip[aria-pressed=true],.design-editor .chips .chip-custom.on{box-shadow:0 0 0 3px #f7f0e1,0 0 0 5px #1f2a44}
.design-editor .chips .chip:focus-visible,.design-editor .chips .chip-custom:focus-within{outline:2px solid #1f2a44;outline-offset:6px}
.design-editor .chips .chip-custom{display:block;background:#fbf6ea;border:1px dashed #9c8656}
.design-editor .chips .chip-custom::before{content:"";position:absolute;inset:7px;border-radius:999px;background:var(--current);box-shadow:0 0 0 1px #1f2a4433}
.design-editor .chips .chip-custom::after{content:"";position:absolute;right:-4px;bottom:-4px;width:17px;height:17px;border-radius:999px;background:#1f2a44 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23f7efdc' stroke-width='3.2' stroke-linecap='round'%3E%3Cpath d='M12 6v12M6 12h12'/%3E%3C/svg%3E") center/11px no-repeat;box-shadow:0 0 0 2px #f7f0e1}
.design-editor .chips .chip-custom input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;padding:0;border:0}
.design-editor .chip-label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* Heading and uploads */
.design-editor .studio-controls label.heading-field{display:grid;gap:10px}
.design-editor .heading-field input{width:100%;min-height:48px;padding:11px 14px;border:1px solid #9c8656;border-radius:10px;background:#fffcf5;color:#1f2a44;font:400 16px Inter,sans-serif;box-shadow:inset 0 1px 2px #6b532a1f}
.design-editor .heading-field input:focus-visible{outline:none;border-color:#1f2a44;box-shadow:0 0 0 3px #1f2a4426}
.design-editor .design-uploads{display:flex;flex-wrap:wrap;gap:8px}
.design-editor .file-button{position:relative;overflow:hidden}
.design-editor .file-button input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
.design-editor .file-button:focus-within{outline:2px solid #1f2a44;outline-offset:3px}
.design-editor .file-icon{width:16px;height:16px;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 16V4M7 9l5-5 5 5'/%3E%3Cpath d='M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 16V4M7 9l5-5 5 5'/%3E%3Cpath d='M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3'/%3E%3C/svg%3E") center/contain no-repeat}
.design-editor .studio-status{margin:0;font:500 14px Inter,sans-serif;color:#2f6b4c}
.design-editor .studio-error{margin:0;padding:12px 14px;border:1px solid #c26a5a;border-radius:10px;background:#f8e5df;color:#8a2a1a;font-size:14px}

/* Selected sticker */
.design-editor .decoration-controls{display:grid;gap:10px;margin:0;padding:14px;border:1px solid #d9c9a6;border-radius:12px;background:#fbf6ea}
.design-editor .decoration-controls legend{padding:0 6px;font:400 18px 'IM Fell English',Georgia,serif;color:#1f2a44}
.design-editor .decoration-controls>div{display:flex;flex-wrap:wrap;gap:8px}
.design-editor .lock-toggle{display:flex;align-items:center;gap:10px;font:500 15px Inter,sans-serif;color:#1f2a44}
.design-editor .lock-toggle input{width:20px;height:20px;accent-color:#1f2a44}

@media(max-width:959px){
 /* Small screens: page preview, then the pickers, then the sticker drawer */
 .design-editor .studio-preview,.design-editor .studio-controls{display:contents}
 .design-editor .studio-bar{order:1}.design-canvas{order:2}.design-editor .studio-controls>*{order:3}.design-editor .sticker-tray{order:4}.design-editor .decoration-controls{order:5}
 .design-page-placeholder{height:150px}
}
@media(max-width:480px){
 .design-editor .paper-tiles{gap:8px}
 .design-editor .tiles .tile{padding:5px 4px 8px;font-size:12px}
 .design-editor .font-tiles .tile-art{font-size:24px}
}
@media(prefers-reduced-motion:reduce){.design-editor *{transition:none!important}.design-editor .sheet-sticker:hover{transform:none}}
</style>

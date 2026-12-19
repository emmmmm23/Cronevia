<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { animate, stagger } from 'animejs'
import AppSheet from '@/components/shared/AppSheet.vue'
import SignInAgain from '@/components/shared/SignInAgain.vue'
import { isSignInRequired } from '@/services/request-errors'
import { loadNotes, saveNote, removeNote, plannerNotesError, type NoteDraft } from '@/services/planner-notes.service'
import { limits, noteColors, noteMatches, parseTags, sortNotes, type NotebookNote, type NoteColor, type NoteStyle } from '@/types/planner-notes'

const tray = ref<HTMLElement>()
let entrance: ReturnType<typeof animate> | undefined
onMounted(() => {
  if (tray.value && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    entrance = animate(tray.value.children, { opacity: [0, 1], y: [10, 0], delay: stagger(55), duration: 380, ease: 'outCubic' })
  }
})
onBeforeUnmount(() => entrance?.revert())

const notes = ref<NotebookNote[]>([]), loading = ref(true), error = ref(''), needsSignIn = ref(false)
const query = ref(''), tag = ref('')
const editing = ref<NoteDraft | null>(null), isNew = ref(false), tagText = ref(''), baseline = ref(''), busy = ref(false), sheetError = ref(''), confirmDelete = ref(false)
const visible = computed(() => sortNotes(notes.value.filter(n => noteMatches(n, query.value, tag.value))))
const allTags = computed(() => [...new Set(notes.value.flatMap(n => n.tags))].sort())
const draftDirty = computed(() => !!editing.value && JSON.stringify({ ...editing.value, tags: parseTags(tagText.value) }) !== baseline.value)
const styles: { id: NoteStyle; label: string }[] = [{ id: 'index', label: 'Index card' }, { id: 'sticky', label: 'Sticky slip' }, { id: 'ticket', label: 'Ticket stub' }]
const colorNames: Record<NoteColor, string> = { cream: 'Cream', rose: 'Rose', sage: 'Sage', sky: 'Sky', ochre: 'Ochre' }

async function load() {
  loading.value = true; error.value = ''; needsSignIn.value = false
  try { notes.value = await loadNotes() }
  catch (e) { needsSignIn.value = isSignInRequired(e); error.value = 'Your notes could not be opened. Check your connection and try again.' }
  finally { loading.value = false }
}
onMounted(load)

function open(note?: NotebookNote, style: NoteStyle = 'index') {
  isNew.value = !note; sheetError.value = ''; confirmDelete.value = false
  editing.value = note ? { id: note.id, title: note.title, body: note.body, style: note.style, color: note.color, pinned: note.pinned, tags: [...note.tags] }
    : { id: crypto.randomUUID(), title: '', body: '', style, color: style === 'sticky' ? 'ochre' : 'cream', pinned: false, tags: tag.value ? [tag.value] : [] }
  tagText.value = editing.value.tags.join(', ')
  baseline.value = JSON.stringify(editing.value)
}
function close(value: boolean) {
  if (value || busy.value) return
  if (draftDirty.value && !confirm('Discard the changes to this note?')) return
  editing.value = null
}
function keep(saved: NotebookNote) { notes.value = [...notes.value.filter(n => n.id !== saved.id), saved] }
async function save() {
  if (!editing.value || busy.value) return
  const draft = { ...editing.value, title: editing.value.title.trim(), body: editing.value.body.trim(), tags: parseTags(tagText.value) }
  if (!draft.title && !draft.body) { sheetError.value = 'Write a title or a few words first.'; return }
  busy.value = true; sheetError.value = ''
  try { keep(await saveNote(draft, isNew.value)); editing.value = null }
  catch (e) {
    // A lost response may have saved the note already: retry as an update.
    if (isNew.value && /duplicate key/i.test(String((e as Error)?.message))) isNew.value = false
    sheetError.value = plannerNotesError(e, 'This note')
  }
  finally { busy.value = false }
}
async function togglePin(note: NotebookNote) {
  try { keep(await saveNote({ ...note, pinned: !note.pinned }, false)) }
  catch (e) { error.value = plannerNotesError(e, 'The pin') }
}
async function remove() {
  if (!editing.value || busy.value) return
  busy.value = true; sheetError.value = ''
  try { await removeNote(editing.value.id); notes.value = notes.value.filter(n => n.id !== editing.value!.id); editing.value = null }
  catch (e) { sheetError.value = plannerNotesError(e, 'This note', 'deleted') }
  finally { busy.value = false }
}
const edited = (n: NotebookNote) => { const d = new Date(n.updated_at); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) }
</script>

<template>
  <main class="notes-page">
    <header class="notes-head" :class="{welcome: !notes.length}">
      <div>
        <h1>Notes</h1>
        <p v-if="!notes.length && !loading">Choose a paper to start your first note.</p>
      </div>
      <div class="tray" role="group" aria-label="New note" ref="tray">
        <button type="button" class="stationery cards" aria-label="New index card" @click="open(undefined, 'index')">
          <span class="art" aria-hidden="true"><i style="text-align:center">Books to<br>borrow</i><b></b></span>
          <span>Index card</span><small>Lists and longer notes</small>
        </button>
        <button type="button" class="stationery pad" aria-label="New sticky slip" @click="open(undefined, 'sticky')">
          <span class="art" aria-hidden="true"><i>Call Lola<br/>at 6 ♡</i></span>
          <span>Sticky slip</span><small>Quick reminders</small>
        </button>
        <button type="button" class="stationery roll" aria-label="New ticket stub" @click="open(undefined, 'ticket')">
          <span class="art" aria-hidden="true"><i>MANILA → BAGUIO</i><b>№ 042</b></span>
          <span>Ticket stub</span><small>Places and plans</small>
        </button>
      </div>
    </header>

    <p v-if="loading" role="status" class="notes-loading">Opening the card drawer…</p>
    <SignInAgain v-else-if="needsSignIn" @restored="load" />
    <p v-else-if="error && !notes.length" role="alert" class="notes-notice">{{ error }} <button type="button" @click="load">Try again</button></p>

    <template v-else>
      <p v-if="error" role="alert" class="notes-notice">{{ error }} <button type="button" @click="error = ''">Dismiss</button></p>
      <div v-if="notes.length" class="finder">
        <label class="search"><span class="sr-only">Search notes</span><input v-model="query" type="search" placeholder="Search notes" /></label>
        <p class="count" aria-live="polite">{{ visible.length }} {{ visible.length === 1 ? 'card' : 'cards' }} in the drawer</p>
        <div v-if="allTags.length" class="tags" role="group" aria-label="Filter by tag">
          <button type="button" :aria-pressed="!tag" @click="tag = ''">All</button>
          <button v-for="t in allTags" :key="t" type="button" :aria-pressed="tag === t" @click="tag = tag === t ? '' : t">{{ t }}</button>
        </div>
      </div>

      <section v-if="notes.length && !visible.length" class="notes-empty">
        <h2>No notes match.</h2>
        <p>Try another word, or show all notes.</p>
        <button type="button" class="new" @click="query = ''; tag = ''">Show all notes</button>
      </section>

      <ul v-else-if="notes.length" class="board">
        <li v-for="(note, i) in visible" :key="note.id" class="note" :class="[note.style, note.color, { pinned: note.pinned }]" :style="{ '--tilt': ((i * 37) % 5 - 2) * 0.45 + 'deg' }">
          <button type="button" class="pin" :aria-pressed="note.pinned" :aria-label="note.pinned ? `Unpin ${note.title || 'note'}` : `Pin ${note.title || 'note'}`" @click="togglePin(note)"><span aria-hidden="true"></span></button>
          <button type="button" class="open" :aria-label="`Edit ${note.title || 'note'}`" @click="open(note)">
            <span v-if="note.title" class="title">{{ note.title }}</span>
            <span v-if="note.body" class="body">{{ note.body }}</span>
            <span class="foot"><span v-for="t in note.tags" :key="t" class="tag">{{ t }}</span><time :datetime="note.updated_at">{{ edited(note) }}</time></span>
          </button>
        </li>
      </ul>
    </template>

    <AppSheet :model-value="!!editing" :title="isNew ? 'New note' : 'Edit note'" @update:model-value="close">
      <form v-if="editing" class="note-form" @submit.prevent="save">
        <label>Title<input v-model="editing.title" :maxlength="limits.noteTitle" :disabled="busy" placeholder="Books to borrow" /></label>
        <label>Note<textarea v-model="editing.body" :maxlength="limits.noteBody" rows="7" :disabled="busy"></textarea></label>
        <label>Tags<input v-model="tagText" :disabled="busy" placeholder="books, gifts" /><small>Separate tags with commas. Up to {{ limits.tags }}.</small></label>
        <fieldset><legend>Paper</legend>
          <label v-for="s in styles" :key="s.id" class="choice"><input v-model="editing.style" type="radio" name="note-style" :value="s.id" :disabled="busy" />{{ s.label }}</label>
        </fieldset>
        <fieldset><legend>Colour</legend>
          <label v-for="c in noteColors" :key="c" class="swatch" :class="c"><input v-model="editing.color" type="radio" name="note-color" :value="c" :disabled="busy" /><span class="sr-only">{{ colorNames[c] }}</span></label>
        </fieldset>
        <label class="choice"><input v-model="editing.pinned" type="checkbox" :disabled="busy" /> Pin to the top</label>
        <p v-if="sheetError" role="alert" class="notes-notice">{{ sheetError }}</p>
        <button type="submit" class="new primary" :disabled="busy">{{ busy ? 'Saving…' : 'Save note' }}</button>
        <template v-if="!isNew">
          <button v-if="!confirmDelete" type="button" class="new" :disabled="busy" @click="confirmDelete = true">Delete note</button>
          <template v-else><p class="confirm">Delete this note? This cannot be undone.</p><button type="button" class="new danger" :disabled="busy" @click="remove">Delete for good</button></template>
        </template>
      </form>
    </AppSheet>
  </main>
</template>

<style scoped>
.notes-page{max-width:1190px;margin:auto;padding:clamp(34px,6vw,88px) clamp(18px,5vw,60px);color:#41352c}
.notes-head{display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:22px;margin-bottom:32px}
.notes-head h1{font:400 clamp(44px,5vw,64px)/1.1 'Crimson Text',Georgia,serif;letter-spacing:-.04em;margin:0}
.notes-head p{font:19px/1.5 'Crimson Text',Georgia,serif;color:#756355;margin:8px 0 0}
.notes-head.welcome{display:block;max-width:960px;margin:3vh auto 0}
.tray{display:flex;flex-wrap:wrap;gap:10px}
.stationery{display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer;border:1px solid #bba78e88;border-radius:7px;padding:10px 14px;min-height:44px;font:500 14px system-ui,sans-serif;color:inherit;background:transparent}
.stationery:hover{background:#a9815b13;border-color:#a9815b}
.stationery::before{content:'+';font:20px/1 system-ui}
.stationery small,.art,.welcome .stationery::before{display:none}
.welcome .tray{display:grid;grid-template-columns:repeat(3,1fr);margin-top:38px;border-block:1px solid #bba78e70;gap:0;padding:30px 0}
.welcome .stationery{flex-direction:column;border:0;border-radius:0;min-width:0;font:600 24px/1.2 'Crimson Text',Georgia,serif;padding:12px 0 24px}
.welcome .stationery+.stationery{border-left:1px solid #bba78e60}
.welcome small{display:block;font:14px/1.5 system-ui,sans-serif;color:#756355}
.welcome .art{color-scheme:light;display:grid;position:relative;place-items:center;width:100%;height:185px;filter:drop-shadow(1px 9px 7px #311d122b);transition:transform .24s ease}
.welcome .stationery:is(:hover,:focus-visible) .art{transform:translateY(-6px) rotate(-2deg)}
.art i{position:relative;color:#3c454f;font:22px/1.2 'Caveat','Segoe Print',cursive}
.cards i{width:172px;height:113px;padding:13px 0;transform:rotate(-7deg);background:linear-gradient(transparent 36px,#bf665d 36px 37px,transparent 37px),repeating-linear-gradient(#fffdf4 0 17px,#a9bfd2 17px 18px);box-shadow:0 2px #d2c4b2,2px 5px #fffdf4,3px 6px #caba9f}
.cards b{position:absolute;width:16px;height:43px;border:2px solid #98825d;border-radius:10px;top:25px;left:calc(50% - 68px);transform:rotate(-7deg)}
.cards b:after{content:'';position:absolute;inset:7px 2px -2px;border:2px solid #ac9873;border-radius:7px}
.pad i{width:133px;height:133px;padding-top:34px;background:linear-gradient(165deg,#f4df88,#fff0aa 85%,#efd07e);transform:rotate(6deg);font-size:26px;box-shadow:0 3px #dcc675}
.pad i:before{content:'';position:absolute;top:-8px;left:30px;width:76px;height:23px;background:repeating-linear-gradient(45deg,#afbeaacf 0 5px,#94ab8fbb 5px 8px);transform:rotate(-11deg)}
.roll .art{transform:rotate(-6deg)}
.roll i{display:grid;align-content:center;padding-right:35px;width:190px;height:89px;background:radial-gradient(circle at 0 50%,transparent 6px,#efb59a 6.5px);color:#623124;font:700 13px 'Courier New',monospace;outline:1px solid #a86048;outline-offset:-9px}
.roll i:after{content:'✦  ADMIT ONE  ✦';font-size:10px;letter-spacing:1px;margin-top:9px}
.roll b{position:absolute;left:calc(50% + 55px);padding:10px 6px;border-left:2px dashed #a86048;color:#66352b;font:12px monospace;writing-mode:vertical-rl}
.finder{display:grid;grid-template-columns:1fr auto;align-items:center;gap:18px;margin:0 0 32px}
.search input{width:min(100%,430px);border:1px solid #bbab95;border-radius:7px;padding:10px 14px;background:transparent;color:inherit;font:16px system-ui;min-height:46px}
.count,.tags button{font:14px system-ui;color:#71583e;margin:0}
.tags{grid-column:1/-1;display:flex;gap:18px;overflow-x:auto;border-bottom:1px solid #baaa9266}
.tags button{border:0;border-bottom:2px solid transparent;cursor:pointer;min-height:44px;background:transparent;padding:0 3px;white-space:nowrap}
.tags button[aria-pressed=true]{color:#7b0323;border-color:currentColor}
@media(max-width:740px){
 .notes-head.welcome{margin-top:0}.welcome .tray{grid-template-columns:1fr;margin-top:24px;padding:0}
 .welcome .stationery{display:grid;white-space:normal;grid-template-columns:40% 1fr;grid-template-rows:1fr 1fr;text-align:left;gap:3px 12px;padding:10px 8px;font-size:22px}
 .welcome .stationery+.stationery{border-left:0;border-top:1px solid #bba78e60}
 .welcome .art{grid-row:1/3;height:116px;width:200px;justify-self:center;scale:.58}
 .welcome .stationery span:nth-child(2){align-self:end}.welcome small{align-self:start;font-size:13px}
 .tray{gap:5px}.stationery{flex:1;font-size:12px;padding:8px 4px;white-space:nowrap;gap:3px}
 .finder{grid-template-columns:1fr;gap:10px}.search input{width:100%}
}
@media(max-width:360px){.welcome .art{scale:.48}.stationery::before{display:none}}
@media(prefers-reduced-motion:reduce){.welcome .art{transition:none}.welcome .stationery:is(:hover,:focus-visible) .art{transform:none}}
.new{min-height:44px;padding:9px 16px;border:1px solid #c3ab85;background:#fdfaf5;color:#7b0323;border-radius:2px;font:500 16px 'Crimson Text',Georgia,serif;cursor:pointer}
.new.primary{background:#7b0323;border-color:#5a0019;color:#fdfaf5}
.new.danger{border-color:#7b0323}
.new:disabled{opacity:.5;cursor:default}
.notes-notice{padding:12px 14px;background:#f5ebdd;border-left:3px solid #c99a2e;font:16px/1.5 'Crimson Text',Georgia,serif;margin:0 0 16px}
.notes-notice button{min-height:36px;margin-left:8px;border:1px solid #c3ab85;background:#fdfaf5;color:#7b0323;padding:4px 10px;cursor:pointer}
.notes-loading{min-height:240px;display:grid;place-items:center;font:italic 18px 'Crimson Text',Georgia,serif;color:#71583e}
/* The board: cards of different stock, slightly askew, laid on the desk. */
.board{list-style:none;margin:0;padding:6px 0 0;columns:1;column-gap:22px;color-scheme:light}
.note{position:relative;break-inside:avoid;margin:0 0 22px;transform:rotate(var(--tilt,0deg));--stock:#fffdf3;--rule:#9fb6d6}
.note.rose{--stock:#f7e1dc}.note.sage{--stock:#e3ead7}.note.sky{--stock:#dfe8f1}.note.ochre{--stock:#f6e3a8}
.open{display:block;width:100%;text-align:left;border:0;cursor:pointer;color:inherit;font:inherit;padding:0;background:transparent}
.title{display:block;margin:0 36px 8px 0;font:700 15px/1.4 'Courier Prime','Courier New',monospace;letter-spacing:.02em;color:#1f2a44;overflow-wrap:anywhere}
.body{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:17px/24px 'Crimson Text',Georgia,serif;color:#2f3a4f;display:-webkit-box;-webkit-line-clamp:10;-webkit-box-orient:vertical;overflow:hidden}
.foot{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px}
.tag{font:12px/1 'Courier Prime','Courier New',monospace;color:#3f6b52;border:1px solid #3f6b5299;padding:4px 6px;border-radius:1px}
.foot time{margin-left:auto;font:italic 13px 'Crimson Text',Georgia,serif;color:#8a7a62}

/* Index card: blue rules and a red head rule. */
.index .open{background:var(--stock);border:1px solid #d7c7b3;box-shadow:0 2px 6px #3b291b14;padding:14px 16px 12px;background-image:linear-gradient(transparent 43px,#c7505066 43px,#c7505066 45px,transparent 45px),repeating-linear-gradient(transparent 0 23px,#9fb6d655 23px 24px);background-position:0 0,0 45px;background-size:100% 100%,100% 24px;background-repeat:no-repeat,repeat-y}
.index .title{min-height:30px}
/* Sticky slip: handwritten, with a strip of tape. */
.sticky .open{background:var(--stock);padding:22px 16px 14px;box-shadow:2px 6px 10px #3b291b1c;clip-path:polygon(0 0,100% 0,100% 94%,94% 100%,0 100%)}
.sticky .title{font:600 24px/1.1 Caveat,cursive;letter-spacing:0}
.sticky .body{font:21px/25px Caveat,cursive}
.sticky{padding-top:10px}
.sticky::before{content:'';position:absolute;z-index:1;top:0;left:calc(50% - 34px);width:68px;height:20px;background:#e9dcc0cc;transform:rotate(-4deg);box-shadow:0 1px 1px #3b291b14}
/* Ticket stub: perforated edge and a numbered counterfoil. */
.ticket .open{background:var(--stock);border:1px solid #c3ab85;padding:14px 16px 12px 30px;-webkit-mask:radial-gradient(circle 6px at 0 50%,transparent 98%,#000) left/100% 100%;mask:radial-gradient(circle 6px at 0 50%,transparent 98%,#000);background-image:radial-gradient(circle,#c3ab85 1.2px,transparent 1.4px);background-size:6px 8px;background-repeat:repeat-y;background-position:16px 0}

.pin{position:absolute;z-index:2;top:6px;right:6px;width:36px;height:36px;border:0;background:transparent;cursor:pointer;display:grid;place-items:center}
.pin span{width:14px;height:14px;border-radius:50%;border:1.5px solid #a08b6b;background:transparent}
.pin[aria-pressed=true] span{border-color:#5a0019;background:radial-gradient(circle at 35% 35%,#d45a5a,#7b0323 70%);box-shadow:1px 2px 2px #3b291b40}
.sticky .pin{top:20px}

.notes-empty{text-align:center;max-width:520px;margin:30px auto;padding:20px}
.notes-empty h2{font:400 32px/1.2 'IM Fell English',Georgia,serif;letter-spacing:0;margin:18px 0 10px;color:#493020}
.notes-empty p{font:18px/1.6 'Crimson Text',Georgia,serif;color:#71583e;margin:0 0 20px}

.note-form{display:grid;gap:16px}
.note-form>label{display:grid;gap:6px;font:16px 'Crimson Text',Georgia,serif;color:#493020}
.note-form :is(input:not([type=radio]):not([type=checkbox]),textarea){width:100%;min-height:46px;border:1px solid #c3ab85;background:#fffdf3;padding:9px 11px;font:17px 'Crimson Text',Georgia,serif;color:#2f3a4f;border-radius:2px}
.note-form small{font:14px 'Crimson Text',Georgia,serif;color:#71583e}
.note-form fieldset{border:0;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:8px 16px}
.note-form legend{font:16px 'Crimson Text',Georgia,serif;color:#493020;margin-bottom:6px;width:100%}
.choice{display:inline-flex;align-items:center;gap:8px;min-height:40px;font:16px 'Crimson Text',Georgia,serif;cursor:pointer}
.choice input{width:18px;height:18px;accent-color:#7b0323}
.swatch{width:40px;height:40px;border:1px solid #c3ab85;border-radius:50%;cursor:pointer;display:grid;place-items:center}
.swatch input{appearance:none;width:100%;height:100%;margin:0;border-radius:50%;cursor:pointer}
.swatch input:checked{box-shadow:inset 0 0 0 3px #fffdf3,0 0 0 2px #2f4b7c}
.swatch.cream{background:#fffdf3}.swatch.rose{background:#f7e1dc}.swatch.sage{background:#e3ead7}.swatch.sky{background:#dfe8f1}.swatch.ochre{background:#f6e3a8}
.confirm{margin:0;font:16px 'Crimson Text',Georgia,serif;color:#7b0323}
.notes-page :is(button,textarea):focus-visible{outline:2px solid #2f4b7c;outline-offset:2px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

@media(min-width:640px){.board{columns:2}}
@media(min-width:980px){.notes-page{padding:40px 28px 80px}.board{columns:3}}
@media(min-width:1240px){.board{columns:4}}
</style>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import AppSheet from '@/components/shared/AppSheet.vue'
import SignInAgain from '@/components/shared/SignInAgain.vue'
import { isSignInRequired } from '@/services/request-errors'
import { loadNotes, saveNote, removeNote, plannerNotesError, type NoteDraft } from '@/services/planner-notes.service'
import { limits, noteColors, noteMatches, parseTags, sortNotes, type NotebookNote, type NoteColor, type NoteStyle } from '@/types/planner-notes'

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
    <header class="notes-head">
      <div>
        <h1>Notes</h1>
        <p>Ideas, lists and things to look up later.</p>
      </div>
      <div class="new-notes" role="group" aria-label="New note">
        <button type="button" class="new primary" @click="open(undefined, 'index')">New index card</button>
        <button type="button" class="new" @click="open(undefined, 'sticky')">New sticky slip</button>
      </div>
    </header>

    <p v-if="loading" role="status" class="notes-loading">Opening the card drawer…</p>
    <SignInAgain v-else-if="needsSignIn" @restored="load" />
    <p v-else-if="error && !notes.length" role="alert" class="notes-notice">{{ error }} <button type="button" @click="load">Try again</button></p>

    <template v-else>
      <p v-if="error" role="alert" class="notes-notice">{{ error }} <button type="button" @click="error = ''">Dismiss</button></p>
      <div v-if="notes.length" class="finder">
        <label class="search"><span class="sr-only">Search notes</span><input v-model="query" type="search" placeholder="Search notes" /></label>
        <div v-if="allTags.length" class="tags" role="group" aria-label="Filter by tag">
          <button type="button" :aria-pressed="!tag" @click="tag = ''">All</button>
          <button v-for="t in allTags" :key="t" type="button" :aria-pressed="tag === t" @click="tag = tag === t ? '' : t">{{ t }}</button>
        </div>
      </div>

      <section v-if="!notes.length" class="notes-empty">
        <div class="empty-card" aria-hidden="true"><span></span><span></span><span></span></div>
        <h2>Your card drawer is empty.</h2>
        <p>Jot down a gift idea, a recipe, or a book someone mentioned. Pin the ones you need to see first.</p>
        <button type="button" class="new primary" @click="open(undefined, 'index')">Write your first note</button>
      </section>
      <section v-else-if="!visible.length" class="notes-empty">
        <h2>No notes match.</h2>
        <p>Try another word, or show all notes.</p>
        <button type="button" class="new" @click="query = ''; tag = ''">Show all notes</button>
      </section>

      <ul v-else class="board">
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
.notes-page{max-width:1240px;margin:auto;padding:28px 16px 72px;color:#2f3a4f}
.notes-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:22px}
.notes-head h1{font:400 clamp(40px,7vw,60px)/1 'IM Fell English',Georgia,serif;letter-spacing:0;margin:0;color:#493020}
.notes-head p{font:italic 19px/1.4 'Crimson Text',Georgia,serif;color:#71583e;margin:6px 0 0}
.new-notes{display:flex;flex-wrap:wrap;gap:8px}
.new{min-height:44px;padding:9px 16px;border:1px solid #c3ab85;background:#fdfaf5;color:#7b0323;border-radius:2px;font:500 16px 'Crimson Text',Georgia,serif;cursor:pointer}
.new.primary{background:#7b0323;border-color:#5a0019;color:#fdfaf5}
.new.danger{border-color:#7b0323}
.new:disabled{opacity:.5;cursor:default}
.notes-notice{padding:12px 14px;background:#f5ebdd;border-left:3px solid #c99a2e;font:16px/1.5 'Crimson Text',Georgia,serif;margin:0 0 16px}
.notes-notice button{min-height:36px;margin-left:8px;border:1px solid #c3ab85;background:#fdfaf5;color:#7b0323;padding:4px 10px;cursor:pointer}
.notes-loading{min-height:240px;display:grid;place-items:center;font:italic 18px 'Crimson Text',Georgia,serif;color:#71583e}
.finder{display:grid;gap:12px;margin-bottom:26px}
.search input{width:100%;max-width:520px;min-height:46px;border:0;border-bottom:1.5px solid #c3ab85;background:transparent;font:18px 'Crimson Text',Georgia,serif;color:#2f3a4f;padding:6px 2px}
.search input:focus{outline:none;border-bottom-color:#2f4b7c}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.tags button{min-height:36px;padding:4px 12px;border:1px solid #c3ab85;border-radius:2px;background:transparent;font:15px 'Crimson Text',Georgia,serif;color:#71583e;cursor:pointer}
.tags button[aria-pressed=true]{background:#3f6b52;border-color:#3f6b52;color:#fdfaf5}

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
.empty-card{position:relative;width:150px;height:96px;margin:auto}
.empty-card span{position:absolute;inset:0;border:1px solid #c3ab85;background:#fffdf3;background-image:linear-gradient(transparent 20px,#c7505055 20px,#c7505055 21px,transparent 21px)}
.empty-card span:nth-child(1){transform:rotate(-7deg) translate(-10px,4px)}.empty-card span:nth-child(2){transform:rotate(4deg) translate(8px,2px)}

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
.notes-page :is(button,input,textarea):focus-visible{outline:2px solid #2f4b7c;outline-offset:2px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

@media(min-width:640px){.board{columns:2}}
@media(min-width:980px){.notes-page{padding:40px 28px 80px}.board{columns:3}}
@media(min-width:1240px){.board{columns:4}}
</style>

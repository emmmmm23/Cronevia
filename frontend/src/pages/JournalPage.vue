<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, shallowRef } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import JournalPostcard from '@/components/journal/JournalPostcard.vue'
import JournalSharing from '@/components/journal/JournalSharing.vue'
import AppSheet from '@/components/shared/AppSheet.vue'
import { listJournals, manageSharing, type SharedJournal } from '@/services/shared-journals'
import { journalDestination, journalEntryDestination, newJournalEntryDestination } from '@/services/journal-routes'
import { fetchJournalIndex, filterCollection, type EntrySort, type JournalSummary } from '@/services/journal-collection'
import { useJournalStore } from '@/stores/journal'
import { useAuthStore } from '@/stores/auth'

const store = useJournalStore(), auth = useAuthStore(), route = useRoute(), router = useRouter()
const journals = ref<SharedJournal[]>([])
const owned = computed(() => journals.value.filter(j => j.role === 'owner'))
const shared = computed(() => journals.value.filter(j => j.role !== 'owner'))
const selected = computed(() => route.query.journal === undefined
  ? owned.value[0] : journals.value.find(j => j.id === route.query.journal))
const isOwner = computed(() => selected.value?.role === 'owner')
const canWrite = computed(() => isOwner.value || selected.value?.role === 'editor')
const sharingOpen = ref(false), leaveOpen = ref(false)
const loading = ref(true), processing = ref(false)
const loadError = ref(''), actionError = ref('')
const confirmation = ref<{ action: 'archive' | 'delete'; id: string } | null>(null)
const entries = shallowRef<JournalSummary[]>([])
const archived = ref(false), search = ref(''), mood = ref(''), month = ref('')
const sort = ref<EntrySort>('newest')
const batchSize = 12, visibleCount = ref(batchSize)

const months = computed(() => [...new Set(entries.value.map(e => e.month))].sort().reverse())
const moods = computed(() => [...new Map(entries.value.filter(e => e.mood).map(e => [e.moodKey, e.mood]))]
  .sort((a, b) => a[1].localeCompare(b[1])))
const filtered = computed(() => filterCollection(entries.value, search.value, mood.value, month.value, sort.value))
const visible = computed(() => filtered.value.slice(0, visibleCount.value))
const filtering = computed(() => !!(search.value || mood.value || month.value))
const monthFormatter = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric' })
const dayFormatter = new Intl.DateTimeFormat('en-PH', { month: 'short' })
const savedFormatter = new Intl.DateTimeFormat('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })
const monthName = (date: string) => monthFormatter.format(new Date(date + '-01T00:00:00'))
const weekday = new Intl.DateTimeFormat('en-PH', { weekday: 'long' })
const shortMonth = (date: string) => dayFormatter.format(new Date(date + 'T00:00:00'))

function clearFilters() {
  search.value = mood.value = month.value = ''
}
watch([search, mood, month, sort, archived], () => {
  visibleCount.value = batchSize
  confirmation.value = null
  actionError.value = ''
})

let accessTimer: ReturnType<typeof setInterval>
let reading: AbortController | undefined
let accessRequest = 0
function invalidate() {
  reading?.abort()
  entries.value = []
  store.clearEntries()
  confirmation.value = null
  sharingOpen.value = leaveOpen.value = false
  clearFilters()
}

async function loadEntries(background = false) {
  const journal = selected.value
  if (!journal) return
  reading?.abort()
  const request = new AbortController()
  reading = request
  if (!background) {
    entries.value = []
    loading.value = true
  }
  try {
    const rows = await fetchJournalIndex(journal.id, archived.value, request.signal)
    if (request.signal.aborted) return
    entries.value = rows
    loadError.value = actionError.value = ''
    if (mood.value && !rows.some(e => e.moodKey === mood.value)) mood.value = ''
    if (month.value && !rows.some(e => e.month === month.value)) month.value = ''
  } catch (error) {
    if (request.signal.aborted) return
    invalidate()
    loadError.value = (error as { status?: number }).status === 403
      ? 'This journal is unavailable or your access has ended.'
      : 'We couldn’t load your entries. Please try again.'
    loading.value = false
  } finally {
    if (!request.signal.aborted) loading.value = false
  }
}

async function refreshJournals(reload = false) {
  const request = ++accessRequest
  const previous = selected.value
  try {
    const next = await listJournals()
    if (request !== accessRequest) return
    journals.value = next || []
    if (!selected.value) {
      invalidate()
      loadError.value = 'This journal is unavailable or your access has ended.'
      loading.value = false
      return
    }
    if (previous?.id !== selected.value.id || previous.role !== selected.value.role) {
      invalidate()
      archived.value = false
      reload = true
    }
    if (reload || loadError.value || !isOwner.value) await loadEntries(!reload)
  } catch {
    if (request !== accessRequest) return
    invalidate()
    journals.value = []
    loading.value = false
    loadError.value = 'We couldn’t check journal access. Please try again.'
  }
}
function checkAccess() {
  if (!processing.value && !loading.value && document.visibilityState === 'visible') void refreshJournals()
}
function switchView(showArchive: boolean) {
  if (!isOwner.value || archived.value === showArchive || processing.value) return
  archived.value = showArchive
  clearFilters()
  void loadEntries()
}
onMounted(() => {
  void refreshJournals(true)
  accessTimer = setInterval(checkAccess, 30000)
  window.addEventListener('focus', checkAccess)
})
onBeforeUnmount(() => {
  accessRequest++
  clearInterval(accessTimer)
  window.removeEventListener('focus', checkAccess)
  invalidate()
})

async function leave() {
  if (!selected.value || isOwner.value || processing.value || !auth.user) return
  processing.value = true
  actionError.value = ''
  try {
    await manageSharing(selected.value.id, 'leave', auth.user.id)
    invalidate()
    await router.replace(journalDestination())
  } catch {
    actionError.value = 'We couldn’t leave this journal. Please try again.'
  } finally {
    processing.value = false
  }
}

async function changeEntry(action: 'archive' | 'restore' | 'delete', id: string) {
  if (processing.value || !isOwner.value || !entries.value.some(e => e.id === id)) return
  processing.value = true
  actionError.value = ''
  try {
    if (action === 'archive') await store.archiveEntry(id)
    else if (action === 'restore') await store.restoreEntry(id)
    else await store.deleteEntry(id)
    // Restored entries belong only to the active view.
    store.clearEntries()
    entries.value = entries.value.filter(e => e.id !== id)
    if (!months.value.includes(month.value)) month.value = ''
    if (!moods.value.some(([key]) => key === mood.value)) mood.value = ''
    confirmation.value = null
  } catch {
    actionError.value = 'We couldn’t confirm that change. Refresh the journal before trying again.'
  } finally {
    processing.value = false
  }
}
</script>

<template>
  <div class="collection">
    <div class="wrapper">
      <header class="masthead">
        <div>
          <h1><span>Journal</span><img src="/stickers-builtin/pencil-01.svg" width="60" height="60" alt=""/></h1>
          <p v-if="selected && journals.length===1" class="title-note">{{ selected.title }} <span>· {{ selected.role }}</span></p>
        </div>
        <div class="actions" v-if="selected">
          <button v-if="isOwner" class="secondary" @click="sharingOpen=true">
            <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1m3-13v7m-3.5-3.5h7"/></svg>
            Share journal
          </button>
          <button v-else class="secondary" @click="actionError=''; leaveOpen=true">Leave journal</button>
          <RouterLink v-if="canWrite" :to="newJournalEntryDestination(selected.id)" class="primary">
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m16 4 1.5-1.5a2.8 2.8 0 0 1 4 4L8 20l-6 2 2-6L16 4Zm-1 1 4 4"/>
            </svg>
            Write an Entry
          </RouterLink>
        </div>
      </header>

      <nav v-if="journals.length > 1" class="shelf" aria-label="Journal collections">
        <div v-for="section in [{label:'My journals',items:owned},{label:'Shared with me',items:shared}]" :key="section.label">
          <template v-if="section.items.length">
            <h2>{{ section.label }}</h2>
            <RouterLink v-for="j in section.items" :key="j.id" :to="journalDestination(j.id)"
              :aria-current="selected?.id===j.id ? 'page' : undefined">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 18H6a2 2 0 0 0 0 4h14V2H6a2 2 0 0 0-2 2v16M8 2v16M12 7h4"/></svg>
              <span>{{ j.title }}<small v-if="j.shared"> · {{ j.role==='owner' ? 'Shared' : j.role }}</small></span>
            </RouterLink>
          </template>
        </div>
      </nav>
      <JournalSharing v-if="selected && isOwner" v-model="sharingOpen" :journal="selected" @changed="refreshJournals()" />
      <AppSheet v-model="leaveOpen" title="Leave this journal?">
        <p>You’ll lose access to these shared pages. You’ll need a new invitation to rejoin.</p>
        <p v-if="actionError" role="alert">{{ actionError }}</p>
        <template #footer>
          <div class="actions">
            <button class="secondary" :disabled="processing" @click="leaveOpen=false; actionError=''">Cancel</button>
            <button class="primary" :disabled="processing" @click="leave">Leave journal</button>
          </div>
        </template>
      </AppSheet>

      <div v-if="loadError" class="empty" role="alert">
        <p>{{ loadError }}</p>
        <button class="secondary" @click="refreshJournals(true)">Try again</button>
        <RouterLink v-if="route.query.journal !== undefined" class="text-link" :to="journalDestination()">Back to my journal</RouterLink>
      </div>
      <template v-else>
        <div v-if="selected" class="tabs">
          <h2 v-if="!isOwner">Entries</h2>
          <button v-else :aria-pressed="!archived" :disabled="processing" @click="switchView(false)">Entries</button>
          <button v-if="isOwner" :aria-pressed="archived" :disabled="processing" @click="switchView(true)">Archive</button>
          <span v-if="!loading" role="status">{{ filtering ? filtered.length+' of ' : '' }}{{ entries.length }} {{ entries.length === 1 ? 'entry' : 'entries' }}</span>
        </div>

        <p v-if="loading" class="empty" role="status">Opening your journal…</p>
        <div v-else-if="!entries.length" class="empty first-page">
          <JournalPostcard v-if="canWrite && !archived"/>
          <h2>{{ archived ? 'Your archive is empty' : canWrite ? 'Your first page is waiting' : 'No shared entries yet' }}</h2>
          <p>{{ archived ? 'Entries you archive will appear here.' : canWrite ? 'Start with a place, a photo, or a few lines about today.' : 'Pages shared with you will appear here.' }}</p>
          <RouterLink v-if="canWrite && !archived && selected" class="primary" :to="newJournalEntryDestination(selected.id)">Write Your First Entry</RouterLink>
        </div>
        <template v-else>
          <div class="index-layout">
            <div v-if="entries.length>1 || filtering" class="filters" role="search" aria-label="Find a journal entry">
              <h2>Find an entry</h2>
              <label class="search">
                <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
                <input type="search" v-model="search" placeholder="Words, places, #tags" aria-label="Search journal entries" />
              </label>
              <select v-if="months.length > 1 || month" v-model="month" aria-label="Filter by month">
                <option value="">All months</option>
                <option v-for="key in months" :key="key" :value="key">{{ monthName(key) }}</option>
              </select>
              <select v-if="moods.length" v-model="mood" aria-label="Filter by mood">
                <option value="">All moods</option>
                <option v-for="[key,label] in moods" :key="key" :value="key">{{ label }}</option>
              </select>
              <select v-model="sort" aria-label="Sort entries">
                <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
                <option value="updated">Last edited</option><option value="title">Title A–Z</option>
              </select>
              <button v-if="filtering && filtered.length" class="filter-reset" @click="clearFilters">Clear filters</button>
            </div>
            <div class="results">
              <p v-if="actionError && !leaveOpen" role="alert" class="warning">{{ actionError }} <button @click="loadEntries()">Refresh</button></p>
              <div v-if="!filtered.length" class="empty">
                <h2>No entries match these filters</h2>
                <button class="secondary" @click="clearFilters">Clear filters</button>
              </div>

              <div v-else class="ledger">
                <article v-for="entry in visible" :key="entry.id">
                  <time :datetime="entry.date" class="date">
                    <span class="weekday">{{ weekday.format(new Date(entry.date + 'T00:00:00')) }}</span>
                    <span>{{ shortMonth(entry.date) }}</span>
                    <strong>{{ entry.date.slice(8,10) }}</strong>
                    <span>{{ entry.date.slice(0,4) }}</span>
                  </time>
                  <div class="entry">
                    <img v-if="entry.sticker" :src="'/stickers-builtin/'+entry.sticker.path" :alt="entry.sticker.name" loading="lazy" class="art" />
                    <h2><RouterLink :to="journalEntryDestination(entry.id)">{{ entry.title || 'Untitled entry' }}</RouterLink></h2>
                    <div class="metadata">
                      <span v-if="entry.draft" class="draft">Draft</span>
                      <span v-if="isOwner && selected?.shared">{{ entry.shared && !entry.draft && !archived ? 'Shared' : 'Private' }}</span>
                      <span v-if="entry.mood">{{ entry.emoji && entry.emoji !== entry.mood ? entry.emoji : '' }} {{ entry.mood }}</span>
                      <span v-if="entry.place">
                        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="10" r="2.5"/><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/></svg>
                        {{ entry.place }}
                      </span>
                      <span v-if="entry.photos">{{ entry.photos }} {{ entry.photos===1?'photo':'photos' }}</span>
                      <span v-if="entry.stickers">{{ entry.stickers }} {{ entry.stickers===1?'sticker':'stickers' }}</span>
                    </div>
                    <p class="excerpt">{{ entry.excerpt }}</p>
                    <div v-if="entry.tags.length" class="tags">
                      <button v-for="tag in entry.tags" :key="tag" :aria-pressed="search==='#'+tag"
                        @click="search=search==='#'+tag ? '' : '#'+tag">#{{ tag }}</button>
                    </div>
                    <div class="footer">
                      <span v-if="entry.updated">Edited {{ savedFormatter.format(new Date(entry.updated)) }}</span>
                      <div class="links">
                        <RouterLink :to="journalEntryDestination(entry.id)" class="text-link">
                          {{ archived ? 'View Entry' : 'Read Entry' }} <span aria-hidden="true">→</span>
                        </RouterLink>
                        <template v-if="isOwner">
                          <button v-if="archived" :disabled="processing" @click="changeEntry('restore',entry.id)">Restore</button>
                          <button v-else :disabled="processing" @click="confirmation={action:'archive',id:entry.id}">Archive</button>
                          <button :disabled="processing" @click="confirmation={action:'delete',id:entry.id}">Delete</button>
                        </template>
                      </div>
                    </div>
                    <div v-if="isOwner && confirmation?.id===entry.id" class="confirm" role="group" aria-label="Confirm entry change">
                      <p>{{ confirmation.action==='delete' ? 'Delete this entry permanently? This cannot be undone.' : 'Move this entry to your archive? You can restore it later.' }}</p>
                      <div class="actions">
                        <button :disabled="processing" class="primary" @click="changeEntry(confirmation.action,entry.id)">
                          {{ confirmation.action==='delete' ? 'Delete Entry' : 'Archive Entry' }}
                        </button>
                        <button :disabled="processing" class="secondary" @click="confirmation=null">Cancel</button>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
              <div v-if="filtered.length > visibleCount" class="more">
                <button class="secondary" @click="visibleCount+=batchSize">Show more entries ({{ filtered.length-visibleCount }} left)</button>
              </div>
            </div>
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<style scoped>
.collection {
  --bg:var(--vintage-page,#faf8f5); --sheet:var(--vintage-card,#fff); --ink:var(--vintage-brand-strong,#34221c);
  --muted:var(--vintage-muted,#67544c); --edge:var(--vintage-line,#d6c9c1); --accent:var(--vintage-brand,#783343);
  --wash:var(--vintage-soft,#f4eee9);
  --teal:light-dark(#245e58,#9fdace);
  --berry:light-dark(#822f49,#ffbdc5);
  min-height:100vh; background:var(--bg); color:var(--ink); overflow-wrap:anywhere;
}
html[data-theme="dark"] .collection {
  --bg:#201c19; --sheet:#2d2723; --ink:#fcf3e0; --muted:#d7c4b1; --edge:#6a5949;
  --wash:#433931; --accent:#f2b4b9;
}
.wrapper { width:min(100%,1180px); margin:auto; padding:clamp(24px,4vw,48px) clamp(16px,4vw,40px) 72px }
.masthead,.actions,.tabs,.shelf,.shelf>div,.links,.footer,.metadata,.tags { display:flex; align-items:center; flex-wrap:wrap }
.masthead,.footer { justify-content:space-between; gap:12px }
.masthead { margin-bottom:24px; align-items:flex-end }
.masthead h1 { font:600 clamp(38px,5vw,54px)/1.1 var(--font-serif); letter-spacing:-.04em }
.title-note { font-size:14px; margin-top:9px; color:var(--muted) }
.title-note span { text-transform:capitalize }
.actions { gap:10px }
button,a { cursor:pointer; touch-action:manipulation }
button:disabled { opacity:.55; cursor:wait }
:is(button,a,input,select):focus-visible { outline:3px solid var(--accent); outline-offset:3px }
svg { width:18px; height:18px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; flex:none }
button,.secondary,.primary,.text-link { display:inline-flex; align-items:center; justify-content:center; min-height:44px; gap:8px; font-size:14px; font-weight:550 }
.secondary,.primary { border-radius:6px; padding:9px 16px; border:1px solid var(--edge) }
.secondary { background:var(--sheet); color:var(--ink) }
.primary { color-scheme:light; background:#245e58; border-color:#245e58; color:#fff9ee; border-radius:9px }
.primary:hover { background:#194942 }
.confirm .primary { background:#87384b; border-color:#87384b }
.secondary:hover,.shelf a:hover { border-color:var(--accent) }
.shelf { align-items:flex-start; margin:0 0 22px; gap:18px 36px }
.shelf>div { gap:8px; min-width:0 }
.shelf>div:empty { display:none }
.shelf h2 { width:100%; font:600 12px var(--font-sans); letter-spacing:.08em; text-transform:uppercase; color:var(--muted) }
.shelf a { display:flex; gap:8px; align-items:center; padding:8px 12px; border:1px solid var(--edge); min-height:44px; font-size:14px; border-radius:4px; max-width:100% }
.shelf small { text-transform:capitalize }
.shelf a[aria-current=page] { background:var(--sheet); border-color:var(--accent); box-shadow:inset 3px 0 var(--accent) }
.tabs { border-bottom:1px solid var(--edge); gap:8px; margin-bottom:22px }
.tabs h2 { font:600 15px var(--font-sans); margin:12px 0 }
.tabs button { color:var(--muted); padding:0 18px; border:1px solid transparent; border-bottom:0; border-radius:9px 9px 0 0 }
.tabs button[aria-pressed=true] { color:var(--teal); background:var(--sheet); border-color:var(--edge); box-shadow:inset 0 3px var(--teal) }
.tabs span { margin-left:auto; font-size:13px; color:var(--muted) }
.index-layout { display:grid; grid-template-columns:minmax(0,1fr); gap:24px; align-items:start }
.results { min-width:0 }
.filters { display:grid; gap:10px; min-width:0 }
.filters h2 { color:var(--ink); font:600 22px/1.3 var(--font-serif); margin:0 0 6px }
.search { position:relative; min-width:0 }
@media(min-width:961px) {
  .index-layout:has(.filters) { grid-template-columns:245px minmax(0,1fr); gap:clamp(24px,3vw,38px) }
  .filters { position:sticky; top:24px }
}
@media(max-height:430px) { .filters { position:static } }
.search svg { color:var(--muted); position:absolute; left:14px; top:50%; transform:translateY(-50%) }
input,select { color:var(--ink); background:var(--sheet); font-size:14px; min-width:0; width:100%; min-height:46px; padding:8px 10px; border:1px solid var(--edge); border-radius:6px; text-overflow:ellipsis }
input { padding-left:42px }
input::placeholder { color:var(--muted); opacity:1 }
.filter-reset { color:var(--berry); justify-self:start; text-decoration:underline; text-underline-offset:4px }
.empty,.more { text-align:center; display:grid; justify-items:center; gap:14px; padding:42px 12px }
.empty h2 { font:600 26px/1.3 var(--font-serif) }
.empty p { color:var(--muted); font-size:15px }
.ledger { background:var(--sheet); border:1px solid var(--edge); border-radius:8px; box-shadow:0 4px 0 -1px var(--sheet),0 4px 0 var(--edge),0 12px 20px -18px #3d2712a3 }
article { display:grid; grid-template-columns:116px minmax(0,1fr) }
article + article { border-top:1px solid var(--edge) }
.date { display:flex; flex-direction:column; align-items:center; border-right:1px solid var(--edge); padding:30px 0; color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:.12em; gap:3px }
.date strong { font:normal 38px/1.1 Georgia,serif; color:var(--berry); letter-spacing:-.04em }
.weekday { font:600 21px/1.2 var(--font-handwriting); color:var(--teal); letter-spacing:normal; text-transform:none; margin-bottom:10px; transform:rotate(-4deg) }
.entry { padding:24px 28px 12px; min-width:0 }
.art { float:right; width:75px; height:75px; object-fit:contain; margin:0 0 8px 12px; transform:rotate(7deg); filter:drop-shadow(1px 3px 1px #452f2420) }
.metadata { color:var(--muted); font-size:12px; gap:6px 16px; margin-bottom:6px }
.metadata:empty { display:none }
.metadata span { display:inline-flex; align-items:center; gap:4px; min-width:0 }
.metadata svg { width:14px; height:14px }
.draft { color:var(--accent); font-weight:650 }
.entry h2 { font:600 clamp(21px,3vw,26px)/1.3 var(--font-serif); letter-spacing:-.02em; margin-bottom:6px }
.excerpt { color:var(--muted); font:17px/1.55 Georgia,serif; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden }
.footer { clear:both; border-top:1px dashed var(--edge); gap:0 14px; margin-top:8px; font-size:12px; color:var(--muted) }
.tags { gap:0 16px; clear:both }
.tags button { color:var(--accent); font-size:13px; max-width:100% }
.tags button[aria-pressed=true],.links :is(a,button):hover,.tags button:hover,.entry h2 a:hover,.filter-reset button:hover { text-decoration:underline; text-underline-offset:4px }
.links { gap:0 18px }
.links button,.links a { font-size:13px }
.text-link { color:var(--teal); font-weight:650 }
.text-link span { font-size:18px }
.confirm,.warning { margin:10px 0; padding:14px; border-left:3px solid var(--accent); background:var(--wash); display:grid; gap:12px; font-size:14px }
@media(max-width:960px) {
  .filters { display:flex; flex-wrap:wrap }
  .filters h2 { display:none }
  .filters .search { flex:1 0 100% }
  .filters select,.filters select:last-child { width:auto; flex:1 1 120px }
  input,select { font-size:16px }
  article { grid-template-columns:100px minmax(0,1fr) }
  .weekday { font-size:18px }
  .entry { padding:22px 20px 10px }
}
@media(max-width:640px) {
  .actions,.filters { gap:8px }
  .secondary,.primary { padding:8px 12px; font-size:13px }
  .tabs { gap:4px; margin-bottom:14px }
  .tabs button { padding-inline:10px }
  .weekday { margin:0; font-size:18px; transform:none; margin-right:6px }
  .index-layout { gap:16px }
  .masthead .actions { width:100%; justify-content:space-between }
  .masthead .secondary { padding-inline:2px; background:transparent; border-color:transparent }
  .tabs span { font-size:12px }
  article { display:block; padding:16px 16px 8px }
  .date { border:0; flex-direction:row; padding:0; gap:6px; letter-spacing:.06em; color:var(--accent) }
  .date strong { font:600 13px var(--font-sans); letter-spacing:normal }
  .entry { padding:8px 0 0 }
  .metadata { gap:5px 10px }
  .art { width:52px; height:52px; margin-top:-25px; margin-left:6px }
  .excerpt { font-size:16px }
  .links { gap:0 14px }
  .tags { gap:0 12px }
}

.collection{background-image:radial-gradient(#98795223 .8px,transparent 1px);background-size:16px 16px}
.masthead h1{display:flex;align-items:center;gap:12px}
.masthead h1 img{width:1.1em;transform:rotate(9deg)}
.masthead h1 span { position:relative; isolation:isolate }
.masthead h1 span::after { content:''; position:absolute; z-index:-1; inset:auto -2% 4% -3%; height:.2em; transform:rotate(-2deg); background:#df995c66; border-radius:46% 12% 18% 17% }
.first-page { border-radius:8px 16px 16px 8px; background:var(--sheet); box-shadow:inset 6px 0 #44736c,0 3px var(--edge),0 6px var(--sheet),0 7px var(--edge); padding:clamp(32px,5vw,58px) 24px }
.first-page h2 { font-size:clamp(24px,3vw,34px); line-height:1.2 }
.first-page p { max-width:36ch; line-height:1.6 }
.first-page .primary { margin-top:8px }
@media(prefers-reduced-motion:no-preference) {
  .art,.masthead h1 img { transition:transform .18s ease-out }
  article:focus-within .art,article:hover .art,.masthead:hover h1 img { transform:rotate(-3deg) translateY(-3px) }
}
.empty .postcard{width:min(230px,75%);margin-bottom:10px}
.ledger{border-left:6px solid #44736c;border-radius:6px 14px 14px 6px}
.ledger article{position:relative}
.ledger article:before{content:'';position:absolute;top:14px;left:-6px;width:6px;height:46px;background:#e9ae5d}
.ledger article:nth-child(3n+2):before{background:#c77061}
.ledger article:nth-child(3n):before{background:#a494be}
.date{background:repeating-linear-gradient(0deg,transparent 0 24px,#97714a12 24px 25px)}
@media(max-width:640px){.date{background:none}}
</style>

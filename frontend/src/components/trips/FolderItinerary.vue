<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import type { TripDay, ItineraryItem } from '@/types'
import { timeLabel } from '@/composables/tripPlanner'
import { conflictingStops, datedStops, itineraryDays } from '@/composables/itineraryDays'

const props = defineProps<{ tripId: string; days: TripDay[]; items: ItineraryItem[]; busy: boolean }>()
const emit = defineEmits<{
  add: [date: string]
  edit: [item: ItineraryItem, field?: 'date' | 'time']
  options: [item: ItineraryItem]
  toggle: [item: ItineraryItem]
  template: []
  reorder: [day: string, from: string, to: string]
}>()

const groups = computed(() => itineraryDays(props.items, props.days))
const overlaps = computed(() => conflictingStops(datedStops(props.items, props.days)))
// The blank date represents flexible plans. Null is the unfiltered itinerary.
const selectedDate = ref<string | null>(null)
const shownGroups = computed(() => groups.value.filter(group => selectedDate.value === null || selectedDate.value === group.date))
const expanded = ref(new Set<string>())
function toggleNotes(id: string) {
  if (expanded.value.has(id)) expanded.value.delete(id)
  else expanded.value.add(id)
}
function dayTab(date: string) {
  return date ? new Date(date + 'T12:00:00').toLocaleDateString('en', { month: 'short', day: 'numeric' }) : 'Unscheduled'
}
// A newly added or rescheduled stop must not disappear behind a previously selected day.
watch(groups, (next, previous) => {
  const filter = selectedDate.value
  if (filter === null) return
  if (next.length < 2 || !next.some(group => group.date === filter)) {
    selectedDate.value = null
    return
  }
  const before = new Map(previous.flatMap(group => group.items.map(item => [item.id, group.date] as const)))
  if (next.some(group => group.date !== filter && group.items.some(item => before.get(item.id) !== group.date))) {
    selectedDate.value = null
  }
})
function dateTitle(date: string) {
  return date ? new Date(date + 'T12:00:00').toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : 'Unscheduled'
}
function journalLink(dayId: string, itemId?: string) {
  return { path: '/journal/new', query: { trip_id: props.tripId, trip_day_id: dayId, itinerary_item_id: itemId } }
}
function reorder(item: ItineraryItem, neighborId?: string) {
  if (neighborId) emit('reorder', item.trip_day_id, item.id, neighborId)
}
</script>
<template>
  <section class="folder-itinerary" aria-label="Places in your trip">
    <div v-if="!items.length" class="folder-empty">
      <div class="travel-kit" aria-hidden="true">
        <img src="/stickers-builtin/ticket-01.svg" alt="" />
        <img src="/stickers-builtin/jeepney-01.svg" alt="" />
        <img src="/stickers-builtin/camera-01.svg" alt="" />
      </div>
      <h2>Where’s your first stop?</h2>
      <p>Add a place now and set its time later, or start with a ready-made day plan.</p>
      <div class="actions">
        <button class="primary" :disabled="busy" @click="emit('add', '')">Add your first place</button>
        <button :disabled="busy" @click="emit('template')">Use a day template</button>
      </div>
    </div>
    <div v-else class="template-bar">
      <div v-if="groups.length > 1" class="day-picker" role="group" aria-label="Filter itinerary by date">
        <button :aria-pressed="selectedDate === null" @click="selectedDate = null">All days</button>
        <button v-for="day in groups" :key="day.date" :aria-pressed="selectedDate === day.date"
          :title="dateTitle(day.date)" @click="selectedDate = day.date">
          {{ dayTab(day.date) }}<span>{{ day.items.length }}</span>
        </button>
      </div>
      <button class="day-template" :disabled="busy" @click="emit('template')">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
          <rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4m8-4v4M4 9h16m-8 3v6m-3-3h6"/>
        </svg>
        Use a day template
      </button>
    </div>
    <section v-for="group in shownGroups" :key="group.date" class="date-section">
      <header>
        <div>
          <h2>{{ dateTitle(group.date) }}</h2>
          <div class="place-count">
            <span>{{ group.items.length }} {{ group.items.length === 1 ? 'place' : 'places' }}</span>
            <span v-if="group.summary.total">{{ group.summary.done }} of {{ group.summary.total }} done</span>
            <span v-if="group.summary.duration">{{ group.summary.duration }} in activities</span>
            <span v-if="group.summary.flexible">{{ group.summary.flexible }} flexible</span>
          </div>
          <progress v-if="group.summary.total" :value="group.summary.done" :max="group.summary.total"
            :aria-label="'Completed stops for ' + dateTitle(group.date)" />
        </div>
        <RouterLink v-for="day in group.days" :key="day.id" class="day-link" :to="journalLink(day.id)">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
            <path d="M12 6C8 3 4 4 2 5v14c3-1 6-2 10 1 4-3 7-2 10-1V5c-2-1-6-2-10 1Zm0 0v14"/>
          </svg>
          {{ group.days.length === 1 ? 'Journal this day' : 'Journal day ' + day.day_number }}
        </RouterLink>
      </header>
      <ol class="stop-list">
        <li v-for="(item, index) in group.items" :key="item.id" class="stop" :class="{ complete: item.status === 'visited' }">
          <span class="marker" aria-hidden="true">{{ item.status === 'visited' ? '✓' : index+1 }}</span>
          <button class="stop-time" :disabled="busy" :aria-label="'Edit time for ' + item.title + ', ' + timeLabel(item)"
            @click="emit('edit', item, 'time')">
            <span>{{ timeLabel(item) }}</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6">
              <path d="m3 13 10-10q2-2 4 0t0 4L7 17l-5 1zM12 5l4 4M3 13l4 4"/>
            </svg>
          </button>
          <article class="stop-ticket">
            <div class="stop-top">
              <h3><button @click="emit('edit', item)" :disabled="busy">{{ item.title }}</button></h3>
              <button class="stop-menu" :aria-label="'Options for ' + item.title" :disabled="busy" @click="emit('options', item)">•••</button>
            </div>
            <p v-if="item.location_name" class="stop-address">
              <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6">
                <path d="M10 18S3.5 11 3.5 7.5a6.5 6.5 0 1 1 13 0C16.5 11 10 18 10 18Z"/><circle cx="10" cy="7.5" r="2"/>
              </svg>
              {{ item.location_name }}
            </p>
            <template v-if="item.description">
              <template v-if="item.description.length > 140 || item.description.split('\n').length > 3">
                <p class="stop-notes">{{ expanded.has(item.id) ? item.description : Array.from(item.description).slice(0, 120).join('').split('\n').slice(0, 3).join('\n') + '...' }}</p>
                <button class="note-action" :aria-expanded="expanded.has(item.id)" @click="toggleNotes(item.id)">
                  {{ expanded.has(item.id) ? 'Show less' : 'Read full note' }}
                </button>
              </template>
              <p v-else class="stop-notes">{{ item.description }}</p>
            </template>
            <div v-if="overlaps.has(item.id)" class="overlap-note">
              <span>Overlaps “{{ overlaps.get(item.id)?.title }}”.</span>
              <button :disabled="busy" @click="emit('edit', item, 'time')">Adjust time</button>
            </div>
            <div class="stop-actions">
              <button v-if="item.status === 'planned' || item.status === 'visited'" class="done-toggle"
                :disabled="busy" :aria-pressed="item.status === 'visited'" :aria-label="'Completed ' + item.title" @click="emit('toggle', item)">
                <span class="tick" aria-hidden="true">{{ item.status === 'visited' ? '✓' : '' }}</span>
                {{ item.status === 'visited' ? 'Completed' : 'Mark done' }}
              </button>
              <span v-else class="inactive">{{ item.status === 'cancelled' ? 'Cancelled' : 'Skipped' }}</span>
              <RouterLink :to="journalLink(item.trip_day_id, item.id)">Journal this stop</RouterLink>
              <button :disabled="busy" @click="emit('edit', item)">Edit place</button>
              <button :disabled="busy" @click="emit('edit', item, 'date')">Move date</button>
              <div v-if="group.neighbors.get(item.id)?.prev || group.neighbors.get(item.id)?.next" class="reorder">
                <button :disabled="busy || !group.neighbors.get(item.id)?.prev" :aria-label="'Move ' + item.title + ' up'" @click="reorder(item, group.neighbors.get(item.id)?.prev)">↑</button>
                <button :disabled="busy || !group.neighbors.get(item.id)?.next" :aria-label="'Move ' + item.title + ' down'" @click="reorder(item, group.neighbors.get(item.id)?.next)">↓</button>
              </div>
            </div>
          </article>
        </li>
      </ol>
      <button class="add-next" :disabled="busy" @click="emit('add', group.date)">＋ Add another place</button>
    </section>
  </section>
</template>
<style scoped>
.folder-itinerary {
  --teal:light-dark(#225f59,#9bd3c5);
  --rust:light-dark(#974530,#f6b295);
  --muted:light-dark(#665944,#d2c5b4);
  --rule:light-dark(#82664752,#dacaa346);
  --sheet:light-dark(var(--vintage-card,#fffdf8),#28241e);
  padding-bottom:max(36px,env(safe-area-inset-bottom));
  min-width:0;
}
.folder-itinerary button { background:transparent; border:0; color:var(--teal); font-size:14px; padding:6px 10px }
.folder-itinerary button:enabled:hover { background:#b99b7926 }
.folder-itinerary :is(a,button):focus-visible { outline:2px solid var(--teal); outline-offset:1px }
.folder-empty {
  border:1px solid var(--rule); border-radius:12px; padding:clamp(24px,5vw,48px) 16px; text-align:center;
  background:radial-gradient(#8b765327 .8px,transparent 1px) 0 0/15px 15px,var(--sheet);
}
.travel-kit { display:flex; align-items:center; justify-content:center; margin-bottom:12px }
.travel-kit img { width:clamp(70px,11vw,98px); transform:rotate(-14deg); filter:drop-shadow(1px 4px 3px #47290d21) }
.travel-kit img:nth-child(2) { width:clamp(106px,17vw,148px); transform:rotate(4deg); margin-inline:-24px; z-index:1 }
.travel-kit img:last-child { transform:rotate(14deg) }
.folder-empty h2 { font-size:clamp(28px,4vw,38px); margin-bottom:10px }
.folder-empty p { max-width:42ch; margin:auto; font:16px/1.55 system-ui,sans-serif; color:var(--muted) }
.folder-empty .actions { justify-content:center; margin-top:22px }
.folder-empty .actions button { padding:10px 16px; border:1px solid var(--rule) }
.folder-empty .actions button.primary,.day-picker button[aria-pressed=true] { background:#245e58; color:#fffaf2; border-color:#245e58 }
.template-bar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px 16px; margin-bottom:12px }
.day-picker { display:flex; gap:4px; max-width:100%; overflow-x:auto; scrollbar-width:thin; padding:3px }
.day-picker button { flex:none; border:1px solid var(--rule); font-weight:500 }
.day-picker span { font-size:12px; opacity:.85 }
.template-bar .day-template { margin-left:auto; font-weight:600 }
.date-section { margin:0 0 30px }
.date-section>header { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:6px 16px; margin-bottom:14px }
.date-section h2 { margin:0 0 6px; font-size:clamp(24px,3vw,30px) }
.place-count { display:flex; flex-wrap:wrap; gap:2px 14px; font-size:13px; color:var(--muted); line-height:1.6 }
.place-count span:nth-child(2) { color:var(--teal); font-weight:600 }
progress { display:block; width:100%; max-width:250px; height:4px; margin-top:9px; appearance:none; border:0; border-radius:3px; background:var(--rule); overflow:hidden }
progress::-webkit-progress-bar { background:transparent }
progress::-webkit-progress-value { background:var(--teal) }
progress::-moz-progress-bar { background:var(--teal) }
.day-link,.stop-actions a,.inactive { display:inline-flex; align-items:center; gap:8px; color:var(--teal); font-size:14px; min-height:44px }
.day-link { font-weight:600 }
.day-link:hover,.stop-actions a:hover,.stop-ticket .note-action:hover,.stop-top h3 button:hover { text-decoration:underline; text-underline-offset:3px }
.stop-list { list-style:none; margin:0; padding:0 }
.stop { position:relative; padding:0 0 16px 38px }
.stop:not(:last-child)::before { content:''; position:absolute; top:32px; bottom:-10px; left:13px; border-left:1px dashed var(--rule) }
.marker { position:absolute; top:8px; left:0; width:28px; height:28px; border-radius:50%; display:grid; place-items:center; font-size:13px; font-weight:600; background:var(--sheet); color:var(--rust); border:1px solid var(--rule) }
.stop .stop-time { justify-content:flex-start; align-self:start; color:var(--rust); padding:0; font-weight:600; font-variant-numeric:tabular-nums; text-align:left; overflow-wrap:anywhere }
.stop-time svg,.stop-address svg { flex-shrink:0 }
.stop-ticket { min-width:0; background:var(--sheet); border:1px solid var(--rule); border-radius:10px; padding:6px 14px; box-shadow:0 2px 2px #6045380a }
.stop-top { display:flex; gap:6px; align-items:start }
.stop-top h3 { margin:0; flex:1; min-width:0 }
.stop-top h3 button { display:block; max-width:100%; font:600 23px/1.2 'Crimson Text',Georgia,serif; text-align:left; padding:6px 0; color:inherit; overflow-wrap:anywhere }
.stop-top .stop-menu { padding:0; letter-spacing:2px }
.stop-address,.stop-notes { font-size:14px; line-height:1.55; margin:0 0 6px; overflow-wrap:anywhere }
.stop-address { display:flex; gap:5px; color:var(--teal) }
.stop-address svg { margin-top:3px }
.stop-notes { white-space:pre-wrap; color:var(--muted) }
.stop-ticket .note-action { padding:0; text-decoration:underline }
.overlap-note { display:flex; align-items:center; gap:0 12px; flex-wrap:wrap; font-size:14px; color:var(--rust); background:#bc663014; border-radius:5px; padding:6px 10px; overflow-wrap:anywhere }
.overlap-note button { padding:0; font-weight:600; text-decoration:underline; text-underline-offset:3px }
.stop-actions { display:flex; align-items:center; flex-wrap:wrap; gap:0 5px; border-top:1px dashed var(--rule); margin-top:6px }
.stop-actions button,.stop-actions a,.inactive { font-size:13px; padding-inline:8px }
.stop-actions .done-toggle,.inactive { padding-left:0; font-weight:600 }
.tick { width:18px; height:18px; flex-shrink:0; display:inline-grid; place-items:center; border:1.5px solid currentColor; border-radius:5px }
.complete .tick,.complete .marker { background:#245e58; color:#fff; border-color:#245e58 }
.inactive { color:var(--muted); font-style:italic }
.reorder { margin-left:auto; display:flex }
.reorder button { font-size:18px }
.date-section .add-next { margin-left:38px; border:1px dashed var(--rule); width:calc(100% - 38px) }
@media(min-width:760px){
  .stop { display:grid; grid-template-columns:136px minmax(0,1fr); gap:12px }
  .stop-ticket { padding:8px 18px }
  .date-section .add-next { margin-left:186px; width:calc(100% - 186px) }
}
@media(max-width:520px){
  .template-bar .day-template { margin-left:0; padding-left:0 }
  .stop-actions { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)) }
  .stop-actions button,.stop-actions a { justify-content:flex-start; text-align:left; padding-inline:0 }
  .reorder { margin-left:0; grid-column:1/-1 }
  .reorder button { justify-content:center }
  .stop-ticket { padding-inline:10px }
  .folder-empty .actions button { width:100% }
}
</style>

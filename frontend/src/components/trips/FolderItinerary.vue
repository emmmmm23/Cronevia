<script setup lang="ts">
import { computed } from 'vue'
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
      <span class="empty-stamp" aria-hidden="true">↗</span>
      <p class="eyebrow">Your trip, one place at a time</p>
      <h2>Start somewhere lovely.</h2>
      <p>A café, a viewpoint, or a little time to wander.<br>Dates and times can come later.</p>
      <div class="actions">
        <button class="primary" :disabled="busy" @click="emit('add', '')">Add your first place</button>
        <button :disabled="busy" @click="emit('template')">Use a day template</button>
      </div>
    </div>
    <div v-else class="template-bar">
      <button :disabled="busy" @click="emit('template')">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
          <rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4m8-4v4M4 9h16m-8 3v6m-3-3h6"/>
        </svg>
        Use a day template
      </button>
    </div>
    <section v-for="group in groups" :key="group.date" class="date-section">
      <header>
        <div>
          <p class="eyebrow">{{ group.date ? 'A day to explore' : 'Room for possibilities' }}</p>
          <h2>{{ dateTitle(group.date) }}</h2>
          <div class="place-count">
            <span>{{ group.items.length }} {{ group.items.length === 1 ? 'place' : 'places' }}</span>
            <span v-if="group.summary.total">{{ group.summary.done }} of {{ group.summary.total }} done</span>
            <span v-if="group.summary.duration">{{ group.summary.duration }} in activities</span>
            <span v-if="group.summary.flexible">{{ group.summary.flexible }} flexible</span>
          </div>
        </div>
        <RouterLink v-for="day in group.days" :key="day.id" class="day-link" :to="journalLink(day.id)">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
            <path d="M12 6C8 3 4 4 2 5v14c3-1 6-2 10 1 4-3 7-2 10-1V5c-2-1-6-2-10 1Zm0 0v14"/>
          </svg>
          {{ group.days.length === 1 ? 'Journal this day' : 'Journal day ' + day.day_number }}
        </RouterLink>
      </header>
      <ol class="stop-list">
        <li v-for="item in group.items" :key="item.id" class="stop" :class="{ complete: item.status === 'visited' }">
          <div class="stop-time">{{ timeLabel(item) }}</div>
          <article class="stop-ticket">
            <div class="stop-top">
              <h3><button @click="emit('edit', item)" :disabled="busy">{{ item.title }}</button></h3>
              <button class="stop-menu" :aria-label="'Options for ' + item.title" :disabled="busy" @click="emit('options', item)">•••</button>
            </div>
            <p v-if="item.location_name" class="stop-address">{{ item.location_name }}</p>
            <p v-if="item.description" class="stop-notes">{{ item.description }}</p>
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
.folder-itinerary{padding-bottom:max(36px,env(safe-area-inset-bottom))}.folder-empty{padding:46px 20px;text-align:center;background:#f5f0e4;border-radius:14px}.empty-stamp{display:inline-grid;place-items:center;border:1px dashed #9ba68b;color:#748067;border-radius:50%;width:58px;height:58px;font-size:32px;transform:rotate(-12deg);margin-bottom:20px}.folder-empty h2{font-size:32px;margin:10px 0}.folder-empty p{line-height:1.7;color:#7d7365}.folder-empty button{margin-top:24px}.date-section{margin:12px 0 32px}.date-section>header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 18px}.date-section h2{font-size:25px;margin:6px 0}.place-count{color:#7d7365;font-size:12px;white-space:nowrap}.stop-list{list-style:none;padding:0;margin:0 0 0 7px;border-left:1px solid #b5bda8}.stop{position:relative;padding:0 0 18px 20px}.stop:before{content:'';position:absolute;left:-5px;top:7px;width:9px;height:9px;background:#879476;border:2px solid #faf6ed;border-radius:50%}.stop-time{font-size:13px;font-weight:600;color:#74283c;font-variant-numeric:tabular-nums;margin-bottom:9px}.stop-ticket{background:#fffaf0;border:1px solid #e3dac8;border-left:3px solid #a3af92;border-radius:3px 12px 12px 3px;padding:8px 16px 10px;box-shadow:0 3px 10px #51412c04;min-width:0}.stop-top{display:flex;align-items:start;gap:8px}.stop-top h3{flex:1;min-width:0;margin:0}.stop-top h3 button{font:24px/1.2 'Crimson Text',Georgia,serif;text-align:left;padding:8px 0;border:0;background:transparent;overflow-wrap:anywhere;display:block}.stop-menu{border:0;background:transparent;min-width:44px;padding:0;letter-spacing:2px}.stop-address{font-size:14px;color:#727c65;line-height:1.5;overflow-wrap:anywhere;margin:0 0 8px}.stop-notes{font-size:14px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:6px 0}.stop-actions{display:flex;gap:4px;flex-wrap:wrap;border-top:1px dashed #ded3bf;margin-top:10px;padding-top:4px}.stop-actions button{font-size:12px;border:0;background:transparent;padding:8px 10px;min-width:44px;min-height:44px}.stop-actions button:first-child{padding-left:0}.overlap-note{font-size:12px;color:#8a633d;line-height:1.5}.add-next{border-style:dashed;background:transparent;margin-left:27px;width:calc(100% - 27px);color:#74283c}.date-section .eyebrow{font-size:10px}@media(min-width:760px){.stop{display:grid;grid-template-columns:130px minmax(0,1fr);gap:10px}.stop:before{top:20px}.stop-time{padding-top:15px}.stop-ticket{padding:12px 20px}.date-section h2{font-size:28px}.add-next{margin-left:167px;width:calc(100% - 167px)}}
</style>
<style scoped>
.folder-empty .actions{justify-content:center;margin-top:22px}
.folder-empty .actions button{margin:0}
.template-bar{display:flex;justify-content:flex-end;margin:-8px 0 12px}
.template-bar button{border:0;background:transparent;padding-inline:0}
.date-section>header{flex-wrap:wrap;column-gap:20px;row-gap:6px}
.place-count{display:flex;flex-wrap:wrap;font-size:13px;color:#655c4b;line-height:1.7}
.place-count span+span::before{content:'·';margin-inline:7px}
.day-link,.stop-actions a,.inactive{display:inline-flex;align-items:center;gap:8px;color:#74283c;font-size:14px;min-height:44px}
.day-link{font-weight:600}
.stop-time{overflow-wrap:anywhere}
.stop-actions{align-items:center}
.stop-actions button,.stop-actions a,.inactive{font-size:13px;padding-inline:9px}
.stop-actions .done-toggle,.inactive{padding-left:0}
.reorder{margin-left:auto;display:flex}
.reorder button{font-size:18px}
.day-link:hover,.stop-actions a:hover,.stop-actions button:enabled:hover,.overlap-note button:hover,.template-bar button:hover{text-decoration:underline;text-underline-offset:3px}
.tick{width:18px;height:18px;display:inline-grid;place-items:center;border:1.5px solid currentColor;border-radius:5px}
.complete .tick{background:#485c39;color:#fff;border-color:#485c39}
.complete .done-toggle{color:#485c39}
.complete .stop-ticket{border-left-color:#536946}
.inactive{color:#655c4b;font-style:italic}
.overlap-note{display:flex;align-items:center;gap:0 12px;flex-wrap:wrap;font-size:14px;color:#794720;overflow-wrap:anywhere}
.overlap-note button{padding:0;background:transparent;border:0;font-weight:600;text-decoration:underline;text-underline-offset:3px}
@media(max-width:520px){
  .template-bar{justify-content:flex-start}
  .stop-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
  .stop-actions button,.stop-actions a{justify-content:flex-start;text-align:left;padding-inline:0}
  .reorder{margin-left:0;grid-column:1/-1}
  .reorder button{justify-content:center}
  .stop-ticket{padding-inline:12px}
}
</style>

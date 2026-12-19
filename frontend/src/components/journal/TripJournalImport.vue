<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppSheet from '@/components/shared/AppSheet.vue'
import api from '@/services/api.service'
import type { ItineraryItem, TripDay } from '@/types'
import { itineraryBlock, journalStops } from './journal-tools'

const props = defineProps<{ trip: string; day?: string; activity?: string; shared: boolean; editable: boolean }>()
const emit = defineEmits<{ insert: [block: string, title: string, date: string | null]; unlink: [] }>()
const open = ref(false), busy = ref(false), error = ref('')
const days = ref<TripDay[]>([]), chosen = ref('')
const useDate = ref(true)
const stops = ref<ReturnType<typeof journalStops>>([])
const dayInfo = computed(() => days.value.find(day => day.id === chosen.value))
const block = computed(() => itineraryBlock(stops.value))
const dayName = (day: TripDay) => day.title || (day.is_ideas ? 'Trip ideas' : 'Day ' + day.day_number)
async function loadStops() {
  const day = dayInfo.value
  stops.value = []
  if (!day) return
  busy.value = true
  error.value = ''
  try {
    const result = await api.get<{data: ItineraryItem[]}>('/trips/' + props.trip + '/days/' + day.id + '/itinerary')
    stops.value = journalStops(day, result.data.data, props.activity)
    if (!stops.value.length && props.activity) error.value = 'This stop may have moved. Check your itinerary or unlink the trip.'
  } catch {
    error.value = 'Couldn’t load the stops. Your writing is unchanged.'
  } finally { busy.value = false }
}
async function preview() {
  open.value = true
  error.value = ''
  days.value = []
  stops.value = []
  busy.value = true
  try {
    const result = await api.get<{data: TripDay[]}>('/trips/' + props.trip + '/days')
    days.value = result.data.data.filter(day => day.trip_id === props.trip && (!props.day || day.id === props.day))
    chosen.value = days.value[0]?.id || ''
    if (!chosen.value) error.value = 'No matching days found. Check the trip or unlink it to keep writing.'
    else await loadStops()
  } catch {
    error.value = 'Couldn’t open this itinerary. You can keep writing or try again.'
  } finally { busy.value = false }
}
function insert() {
  if (!dayInfo.value || !block.value || !props.editable || busy.value) return
  emit('insert', block.value, props.activity ? stops.value[0].title : dayName(dayInfo.value), useDate.value ? dayInfo.value.date : null)
  open.value = false
}
</script>
<template>
  <div class="trip-actions">
    <RouterLink :to="'/trips/'+trip">Open linked trip ↗</RouterLink>
    <button v-if="editable" @click="preview">{{activity ? 'Add linked stop' : 'Add from itinerary'}}</button>
    <button v-if="editable" aria-label="Unlink trip" @click="emit('unlink')">×</button>
  </div>
  <AppSheet v-if="open && editable" v-model="open" title="From your itinerary">
    <div class="import">
      <label v-if="days.length>1">Trip day
        <select v-model="chosen" :disabled="busy" @change="loadStops">
          <option v-for="d in days" :key="d.id" :value="d.id">{{dayName(d)}} {{d.date}}</option>
        </select>
      </label>
      <strong v-else-if="dayInfo">{{dayName(dayInfo)}}</strong>
      <p v-if="busy" role="status">Opening stops…</p>
      <div v-else-if="error" role="alert">{{error}} <button @click="preview">Try again</button></div>
      <p v-else-if="!stops.length">There are no stops on this day.</p>
      <template v-else>
        <p>Copy stop names and times as a checklist. Changes to the list stay in this entry.</p>
        <p v-if="shared" class="warning">Journal members will see the stops you add to this shared entry.</p>
        <label v-for="stop in stops" :key="stop.id" class="stop">
          <input type="checkbox" v-model="stop.include"/><time v-if="stop.time">{{stop.time}}</time>
          <span>{{stop.title}}</span><small v-if="stop.done">Visited</small>
        </label>
        <label v-if="dayInfo?.date" class="date"><input type="checkbox" v-model="useDate"/> Use {{dayInfo.date}} as the entry date</label>
      </template>
    </div>
    <template #footer><button class="insert" :disabled="busy || !block" @click="insert">Append to story</button></template>
  </AppSheet>
</template>
<style scoped>
.trip-actions,.import label{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.trip-actions a,.trip-actions button,.import button{display:inline-flex;min-height:44px;align-items:center;padding:7px 10px;color:#732d40;background:none;border:0;text-decoration:underline;text-underline-offset:3px;font-size:14px;cursor:pointer}
.trip-actions button:last-child{font-size:22px;min-width:44px;justify-content:center}
.import{font-size:15px;line-height:1.55;color:#513b28;overflow-wrap:anywhere}
.import strong{font:24px Georgia,serif}
.import label{min-height:48px}
.import select{max-width:100%;padding:10px;border:1px solid #baa890;background:#fffaf0;border-radius:6px;font-size:16px}
.import input{width:20px;height:20px;accent-color:#74283c}
.stop{border-bottom:1px solid #dccfb9}.stop span{flex:1}.stop time,.stop small{color:#625d49}
.warning{font-weight:600;color:#732d40}.date{margin-top:10px}
.insert{cursor:pointer;border:0;border-radius:7px;background:#74283c;color:#fffaf0;font-size:15px;min-height:46px;width:100%}
.insert:disabled{opacity:.55;cursor:default}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { TripDay, ItineraryItem } from '@/types'
import { activityTimeError } from '@/composables/tripPlanner'
import { conflictingStops, datedStops, dayTemplates, makeDayDraft, type DraftStop, type TemplateName } from '@/composables/itineraryDays'
import AppSheet from '@/components/shared/AppSheet.vue'

const props = defineProps<{
  days: TripDay[]
  items: ItineraryItem[]
  initialDate: string
  saveStop: (date: string, stop: DraftStop) => Promise<void>
}>()
const emit = defineEmits<{ close: [saved: number]; busy: [value: boolean]; dirty: [value: boolean] }>()
const date = ref(props.initialDate)
const name = ref<TemplateName>('City walk')
const rows = ref(makeDayDraft(name.value))
const baseline = ref(JSON.stringify(rows.value))
const edited = computed(() => JSON.stringify(rows.value) !== baseline.value)
const dirty = computed(() => edited.value || date.value !== props.initialDate)
watch(dirty, value => emit('dirty', value))
const pending = computed(() => rows.value.filter(row => row.selected && !row.saved))
const saved = computed(() => rows.value.filter(row => row.saved).length)
const saving = ref(false)
const saveError = ref('')
const issues = computed(() => new Map(pending.value.map(row => [
  row.id,
  !row.title.trim() ? 'Enter a place or remove this stop.' :
  row.scheduled_time && row.end_time && row.end_time <= row.scheduled_time ?
    'Choose a later end time. Use Add place for overnight plans.' : activityTimeError(row),
])))
const canSubmit = computed(() => !!pending.value.length && !saving.value && ![...issues.value.values()].some(Boolean))
const conflicts = computed(() => conflictingStops([
  ...datedStops(props.items, props.days),
  ...pending.value.map(row => ({ ...row, duration_minutes: null, date: date.value, status: 'planned' as const })),
]))

function switchTemplate(event: Event) {
  const select = event.target as HTMLSelectElement
  if (edited.value && !confirm('Replace your edited stops with the new template?')) {
    select.value = name.value
    return
  }
  name.value = select.value as TemplateName
  rows.value = makeDayDraft(name.value)
  baseline.value = JSON.stringify(rows.value)
}

function close() {
  if (saving.value) return
  if (saveError.value && !confirm('Some changes could not be confirmed. Close and check the itinerary after reloading?')) return
  if (!saveError.value && dirty.value && !confirm('Discard this day draft?')) return
  emit('close', saved.value)
}

async function addSelected() {
  if (!canSubmit.value) return
  saving.value = true
  emit('busy', true)
  saveError.value = ''
  try {
    // Keep these IDs across retries, including a response lost after a successful write.
    for (const row of pending.value) {
      await props.saveStop(date.value, row)
      row.saved = true
    }
    emit('close', saved.value)
  } catch {
    saveError.value = 'Could not confirm every stop. ' + saved.value + ' confirmed so far. Retry to finish without duplicating stops.'
  } finally {
    saving.value = false
    emit('busy', false)
  }
}
</script>

<template>
  <AppSheet :model-value="true" title="Plan from a template" @update:model-value="close">
    <form id="day-template-form" class="template-list" @submit.prevent="addSelected">
      <div class="template-fields">
        <label>Day template
          <select :value="name" :disabled="saving || !!saveError" @change="switchTemplate">
            <option v-for="(_, key) in dayTemplates" :key="key" :value="key">{{ key }}</option>
          </select>
        </label>
        <label>Day (optional)
          <input v-model="date" type="date" :disabled="saving || !!saveError" />
        </label>
      </div>
      <p>Choose stops and adjust the times. Leave the date blank for unscheduled places. Existing plans stay as they are.</p>
      <fieldset v-for="(row, index) in rows" :key="row.id" :disabled="saving || row.saved || !!saveError">
        <div class="row-name">
          <label><input type="checkbox" v-model="row.selected" :aria-label="'Include stop ' + (index + 1)" /></label>
          <input v-model="row.title" :aria-label="'Stop ' + (index + 1) + ' name'" :disabled="!row.selected" maxlength="255" />
        </div>
        <div v-if="row.selected && !row.saved" class="template-fields">
          <label>Start <input v-model="row.scheduled_time" type="time" :aria-label="'Start for stop ' + (index + 1)" /></label>
          <label>End <input v-model="row.end_time" type="time" :aria-label="'End for stop ' + (index + 1)" /></label>
        </div>
        <p v-if="row.saved" class="confirmed">Added to your trip</p>
        <p v-else-if="issues.get(row.id)" class="advice">{{ issues.get(row.id) }}</p>
        <p v-else-if="conflicts.has(row.id)" class="advice">Overlaps “{{ conflicts.get(row.id)?.title }}”. Adjust the times or keep both.</p>
      </fieldset>
    </form>
    <template #footer>
      <p v-if="saveError" class="notice" role="alert">{{ saveError }}</p>
      <div class="actions">
        <button :disabled="saving" @click="close">{{ saveError ? 'Close' : 'Cancel' }}</button>
        <button class="primary" form="day-template-form" type="submit" :disabled="!canSubmit">
          {{ saving ? 'Adding stops…' : saveError ? 'Retry remaining stops' : 'Add ' + pending.length + (pending.length === 1 ? ' stop' : ' stops') }}
        </button>
      </div>
    </template>
  </AppSheet>
</template>

<style scoped>
.template-list{display:grid;gap:14px;min-width:0;grid-template-columns:minmax(0,1fr)}
.template-list p{font-size:14px;line-height:1.5;color:#655c4b;overflow-wrap:anywhere}
.template-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.template-fields label{min-width:0}
.template-list fieldset{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;margin:0;padding:14px 0 0;border:0;border-top:1px dashed #d7c7b3}
.row-name{display:grid;grid-template-columns:44px minmax(0,1fr);align-items:center}
.row-name label{height:48px;align-items:center;cursor:pointer}
.template-list .advice{color:#74283c}
.template-list .confirmed{color:#485d3a}
.template-list input:disabled{opacity:.75}
.actions{justify-content:flex-end}
@media(max-width:430px){.template-list>.template-fields{grid-template-columns:minmax(0,1fr)}.template-list input[type=time]{padding-inline:6px}}
</style>

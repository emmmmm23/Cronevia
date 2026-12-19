<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import PlannerList from '@/components/planner/PlannerList.vue'
import SignInAgain from '@/components/shared/SignInAgain.vue'
import { isSignInRequired } from '@/services/request-errors'
import { loadWeek, saveWeek, plannerNotesError } from '@/services/planner-notes.service'
import { addDays, carryForward, isoDate, limits, parseDate, weekDates, weekNumber, weekProgress, weekRange, weekStart, type PlannerWeek } from '@/types/planner-notes'

const route = useRoute(), router = useRouter()
const today = isoDate(new Date())
const start = computed(() => {
  const asked = String(route.params.week || '')
  return /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(parseDate(asked).getTime()) ? weekStart(asked) : weekStart(today)
})
const week = ref<PlannerWeek | null>(null), saved = ref(''), loading = ref(true), error = ref(''), needsSignIn = ref(false)
const status = ref<'idle' | 'saving' | 'saved' | 'error'>('idle'), saveError = ref(''), carryMessage = ref('')
const dirty = computed(() => !!week.value && JSON.stringify(week.value) !== saved.value)
const dates = computed(() => weekDates(start.value))
const progress = computed(() => week.value ? weekProgress(week.value) : { done: 0, total: 0 })
const isThisWeek = computed(() => start.value === weekStart(today))
const dayName = (d: string, style: 'long' | 'short' = 'long') => parseDate(d).toLocaleDateString('en-GB', { weekday: style })
const dayLabel = (d: string) => parseDate(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

async function load() {
  loading.value = true; error.value = ''; needsSignIn.value = false; carryMessage.value = ''
  try { const w = await loadWeek(start.value); week.value = w; saved.value = JSON.stringify(w); status.value = 'idle' }
  catch (e) { needsSignIn.value = isSignInRequired(e); error.value = 'This week’s pages could not be opened. Check your connection and try again.' }
  finally { loading.value = false }
}

let timer: ReturnType<typeof setTimeout> | undefined, inFlight: Promise<void> | null = null
async function save() {
  clearTimeout(timer)
  if (inFlight) await inFlight
  if (!week.value || !dirty.value) return
  const snapshot = JSON.stringify(week.value)
  status.value = 'saving'; saveError.value = ''
  let failed = false
  inFlight = (async () => {
    try { await saveWeek(JSON.parse(snapshot)); saved.value = snapshot; status.value = dirty.value ? 'saving' : 'saved' }
    catch (e) { failed = true; status.value = 'error'; saveError.value = plannerNotesError(e, 'This week') }
  })()
  await inFlight; inFlight = null
  if (dirty.value && !failed) schedule()
}
function schedule() { clearTimeout(timer); timer = setTimeout(() => void save(), 900) }
watch(week, () => { if (dirty.value) { status.value = 'saving'; schedule() } }, { deep: true })
watch(start, async () => { await save(); await load() }, { immediate: true })

function go(target: string) { void router.push({ name: 'planner.week', params: { week: target } }) }
async function carryOver() {
  if (!week.value) return
  carryMessage.value = ''
  try {
    const previous = await loadWeek(addDays(start.value, -7))
    const existing = new Set(week.value.days.flat().map(t => t.text.trim().toLowerCase()))
    const moving = carryForward(previous).filter(t => !existing.has(t.text.trim().toLowerCase()))
    const room = limits.tasksPerDay - week.value.days[0].length
    week.value.days[0] = [...week.value.days[0], ...moving.slice(0, Math.max(0, room))]
    carryMessage.value = moving.length ? `${Math.min(moving.length, room)} unfinished ${moving.length === 1 ? 'task' : 'tasks'} moved to Monday.` : 'Last week has nothing left unfinished.'
  } catch { carryMessage.value = 'Last week could not be opened. Try again in a moment.' }
}
// Done tasks counted in fives, the way you would on paper: four strokes and a bar across.
const tallyGroups = computed(() => { const g: number[] = []; for (let left = progress.value.done; left > 0; left -= 5) g.push(Math.min(5, left)); return g })
const statusText = computed(() => status.value === 'saving' ? 'Saving…' : status.value === 'saved' ? 'Saved' : status.value === 'error' ? 'Not saved' : '')

onBeforeRouteLeave(async () => { await save(); return !dirty.value || confirm('This week has changes that are not saved yet. Leave anyway?') })
function beforeUnload(e: BeforeUnloadEvent) { if (dirty.value) e.preventDefault() }
window.addEventListener('beforeunload', beforeUnload)
onBeforeUnmount(() => { clearTimeout(timer); window.removeEventListener('beforeunload', beforeUnload) })
</script>

<template>
  <main class="planner-page">
    <header class="planner-head">
      <div>
        <h1>Week {{ weekNumber(start) }}</h1>
        <p class="range">{{ weekRange(start) }}</p>
      </div>
      <!-- On phones the page corners sit far below, so the week can also be turned from here. -->
      <nav class="week-step" aria-label="Choose a week">
        <button type="button" aria-label="Previous week" @click="go(addDays(start, -7))">‹ Week {{ weekNumber(addDays(start, -7)) }}</button>
        <button type="button" aria-label="Next week" @click="go(addDays(start, 7))">Week {{ weekNumber(addDays(start, 7)) }} ›</button>
      </nav>
    </header>

    <p v-if="loading" role="status" class="planner-loading">Opening this week…</p>
    <SignInAgain v-else-if="needsSignIn" @restored="load" />
    <p v-else-if="error" role="alert" class="planner-notice">{{ error }} <button type="button" @click="load">Try again</button></p>

    <template v-else-if="week">
      <div class="planner-tools">
        <p class="tally">
          <template v-if="progress.total">
            <span class="sticks" aria-hidden="true"><span v-for="(g, i) in tallyGroups" :key="i" class="group" :class="'n' + g"><i v-for="k in Math.min(g, 4)" :key="k"></i></span></span>
            {{ progress.done }} of {{ progress.total }} done
          </template>
          <span v-else>Nothing planned yet</span>
        </p>
        <button type="button" class="carry" @click="carryOver"><span class="migrate" aria-hidden="true">›</span>Bring over last week’s unfinished tasks</button>
        <span class="save-state" role="status">{{ statusText }}</span>
      </div>
      <p v-if="carryMessage" role="status" class="planner-notice">{{ carryMessage }}</p>
      <p v-if="status === 'error'" role="alert" class="planner-notice">{{ saveError }} <button type="button" @click="save">Save again</button></p>

      <div class="spread">
        <button v-if="!isThisWeek" type="button" class="ribbon" @click="go(weekStart(today))">Back to this week</button>
        <span v-else class="ribbon" aria-hidden="true">This week</span>
        <section class="page left" aria-label="Monday to Wednesday">
          <label class="focus">
            <span>This week, I want to</span>
            <input v-model="week.focus" :maxlength="limits.focus" placeholder="slow down and write more letters" />
          </label>
          <article v-for="(d, n) in dates.slice(0, 3)" :key="d" class="day" :class="{ today: d === today }">
            <h2><span class="num">{{ parseDate(d).getDate() }}</span> {{ dayName(d) }}</h2>
            <PlannerList v-model="week.days[n]" :label="`Add a task for ${dayLabel(d)}`" />
          </article>
        </section>
        <div class="gutter" aria-hidden="true"></div>
        <section class="page right" aria-label="Thursday to Sunday">
          <article v-for="(d, n) in dates.slice(3, 5)" :key="d" class="day" :class="{ today: d === today }">
            <h2><span class="num">{{ parseDate(d).getDate() }}</span> {{ dayName(d) }}</h2>
            <PlannerList v-model="week.days[n + 3]" :label="`Add a task for ${dayLabel(d)}`" />
          </article>
          <div class="weekend">
            <article v-for="(d, n) in dates.slice(5)" :key="d" class="day" :class="{ today: d === today }">
              <h2><span class="num">{{ parseDate(d).getDate() }}</span> {{ dayName(d) }}</h2>
              <PlannerList v-model="week.days[n + 5]" :label="`Add a task for ${dayLabel(d)}`" />
            </article>
          </div>
          <div class="week-margin">
            <article class="goals">
              <h2>Goals for the week</h2>
              <PlannerList v-model="week.goals" :max="limits.goals" label="Add a goal for this week" placeholder="Add a goal" />
            </article>
            <label class="margin-notes">
              <span>Notes</span>
              <textarea v-model="week.notes" :maxlength="limits.notes" rows="5" placeholder="Phone numbers, a quote, a shopping list…"></textarea>
            </label>
          </div>
        </section>
        <nav class="corners" aria-label="Turn the page">
          <button type="button" class="corner prev" aria-label="Previous week" @click="go(addDays(start, -7))"><span>Week {{ weekNumber(addDays(start, -7)) }}</span></button>
          <button type="button" class="corner next" aria-label="Next week" @click="go(addDays(start, 7))"><span>Week {{ weekNumber(addDays(start, 7)) }}</span></button>
        </nav>
      </div>
    </template>
  </main>
</template>

<style scoped>
.planner-page{max-width:1280px;margin:auto;padding:28px 16px 64px;color:#2f3a4f}
.planner-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:18px;margin-bottom:18px}
.planner-head h1{font:400 clamp(40px,7vw,60px)/1 'IM Fell English',Georgia,serif;letter-spacing:0;margin:0;color:#493020}
.range{font:italic 19px/1.4 'Crimson Text',Georgia,serif;color:#71583e;margin:6px 0 0}
.week-step{display:flex;gap:6px}
.week-step button,.planner-notice button{min-height:44px;padding:8px 12px;border:1px solid #c3ab85;background:#fdfaf5;color:#7b0323;border-radius:2px;font:500 16px 'Crimson Text',Georgia,serif;cursor:pointer}
.carry{min-height:44px;display:inline-flex;align-items:center;gap:10px;padding:6px 4px;border:0;background:transparent;color:#1f2a44;font:italic 17px 'Crimson Text',Georgia,serif;cursor:pointer}
.carry:hover{color:#7b0323}
.migrate{display:grid;place-items:center;width:26px;height:26px;border:1.5px solid currentColor;border-radius:50%;font:700 18px/1 Georgia,serif;font-style:normal}
.sticks{display:inline-flex;gap:9px;margin-right:10px;vertical-align:middle}
.group{position:relative;display:inline-flex;gap:3px;height:20px;align-items:stretch}
.group i{width:2px;background:#3f6b52;border-radius:1px;transform:rotate(3deg)}
.group i:nth-child(2){transform:rotate(-2deg);height:94%}.group i:nth-child(3){transform:rotate(4deg)}
.group.n5::after{content:'';position:absolute;left:-4px;right:-4px;top:9px;height:2px;background:#3f6b52;transform:rotate(-24deg)}
/* Ribbon bookmark hanging from the top of the spread. */
.ribbon{position:absolute;z-index:3;top:-6px;right:22px;width:44px;min-height:104px;padding:12px 0 22px;border:0;background:#7b0323;color:#fdfaf5;font:600 12px/1.15 'Crimson Text',Georgia,serif;text-align:center;writing-mode:vertical-rl;clip-path:polygon(0 0,100% 0,100% 100%,50% 86%,0 100%);box-shadow:0 2px 3px #2b1f1740;cursor:pointer;display:flex;align-items:center;justify-content:center}
span.ribbon{cursor:default;opacity:.92}
button.ribbon:hover{background:#5a0019}
/* Curled page corners turn the week. */
.corners{display:none}
.corner{position:absolute;z-index:3;bottom:-1px;width:86px;height:86px;border:0;padding:0;cursor:pointer;background:transparent}
.corner span{position:absolute;bottom:10px;font:italic 15px 'Crimson Text',Georgia,serif;color:#493020;white-space:nowrap;transition:transform .2s}
.corner::before{content:'';position:absolute;bottom:0;width:46px;height:46px;transition:width .2s,height .2s;box-shadow:-2px -2px 5px #2b1f1726}
.corner.prev{left:-1px}.corner.prev::before{left:0;background:linear-gradient(45deg,#f5ebdd 50%,#e5d4bb 50%,#fffdf3 72%);border-top-right-radius:3px}.corner.prev span{left:54px;bottom:6px}
.corner.next{right:-1px}.corner.next::before{right:0;background:linear-gradient(-45deg,#f5ebdd 50%,#e5d4bb 50%,#fffdf3 72%);box-shadow:2px -2px 5px #2b1f1726;border-top-left-radius:3px}.corner.next span{right:54px;bottom:6px}
.corner:hover::before,.corner:focus-visible::before{width:62px;height:62px}
.corner:hover span{transform:translateY(-2px)}
.planner-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin:0 0 14px}
.tally{margin:0;font:17px 'Crimson Text',Georgia,serif;color:#3f6b52}
.carry{border-style:dashed}
.save-state{margin-left:auto;font:italic 15px 'Crimson Text',Georgia,serif;color:#71583e;min-height:1em}
.planner-notice{padding:12px 14px;background:#f5ebdd;border-left:3px solid #c99a2e;font:16px/1.5 'Crimson Text',Georgia,serif;margin:0 0 14px}
.planner-loading{min-height:240px;display:grid;place-items:center;font:italic 18px 'Crimson Text',Georgia,serif;color:#71583e}

/* A week on two facing pages, stitched at the gutter. */
.spread{position:relative;display:grid;gap:18px;color-scheme:light}
.page{position:relative;background:#fffdf3;border:1px solid #d7c7b3;padding:18px 18px 22px;box-shadow:0 1px 0 #e5d4bb,0 2px 0 #fdfaf5,0 3px 0 #d7c7b3;background-image:linear-gradient(90deg,transparent 46px,#d9a3a066 46px,#d9a3a066 47px,transparent 47px)}
.gutter{display:none}
.focus{display:block;padding:0 54px 12px 40px;border-bottom:2px solid #2f4b7c33;margin-bottom:6px}
.focus span{display:block;font:italic 15px 'Crimson Text',Georgia,serif;color:#71583e}
.focus input{width:100%;min-height:40px;border:0;background:transparent;font:23px/1.3 Caveat,cursive;color:#2f4b7c;padding:0}
.focus input:focus{outline:none}.focus:focus-within{border-bottom-color:#2f4b7c}
.day{padding:12px 0 8px 40px;position:relative}
.day h2{margin:0 0 4px;font:400 20px/1.2 'IM Fell English',Georgia,serif;color:#493020;letter-spacing:0}
.num{position:absolute;left:0;top:10px;width:32px;text-align:center;font:400 24px/1.2 'IM Fell English',Georgia,serif;color:#7b0323}
.today .num::before{content:'';position:absolute;inset:-5px -1px -3px -1px;border:2px solid #7b0323;border-radius:48% 52% 45% 55%;transform:rotate(-8deg);opacity:.75}
.today h2::after{content:'today';margin-left:10px;font:18px Caveat,cursive;color:#7b0323}
.weekend{display:grid;gap:0}
.week-margin{display:grid;gap:14px;margin-top:14px}
.goals{background:#fdfaf5;border:1px solid #c3ab85;padding:12px 14px;transform:rotate(-.4deg)}
.goals h2,.margin-notes span{display:block;margin:0 0 4px;font:400 19px 'IM Fell English',Georgia,serif;color:#3f6b52;letter-spacing:0}
.margin-notes{display:block;padding:12px 14px;background:#f5ebdd;border:1px dashed #c3ab85}
.margin-notes textarea{width:100%;border:0;background:transparent;resize:vertical;font:21px/27px Caveat,cursive;color:#2f4b7c;background-image:linear-gradient(transparent 26px,#c9b99a66 26px);background-size:100% 27px;min-height:130px;padding:0}
.margin-notes textarea:focus{outline:none}.margin-notes:focus-within{border-color:#2f4b7c}
.planner-page :is(button,input,textarea):focus-visible{outline:2px solid #2f4b7c;outline-offset:2px}

@media(min-width:900px){
  .planner-page{padding:40px 28px 80px}
  .spread{grid-template-columns:1fr 14px 1fr;gap:0;filter:drop-shadow(0 10px 18px #3b291b14)}
  .page{padding:26px 26px 30px;box-shadow:none}
  .left{border-right:0;border-radius:4px 0 0 4px}
  .right{border-left:0;border-radius:0 4px 4px 0;background-image:none}
  .gutter{display:block;background:linear-gradient(90deg,#e5d4bb,#fffdf3 35%,#fffdf3 65%,#e5d4bb);border-block:1px solid #d7c7b3}
  .weekend{grid-template-columns:1fr 1fr;gap:18px}
  .weekend .day{padding-left:40px}
  .week-margin{grid-template-columns:1.1fr 1fr;align-items:start}
}
@media(min-width:900px){.corners{display:block}.week-step{display:none}.page{padding-bottom:70px!important}}
@media(max-width:420px){.week-step{width:100%}.week-step button{flex:1;padding-inline:8px}.save-state{margin-left:0}}
</style>

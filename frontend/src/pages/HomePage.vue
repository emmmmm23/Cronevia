<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useDashboardStore } from '@/stores/dashboard'
import PlannerList from '@/components/planner/PlannerList.vue'
import { loadWeek, saveWeek, loadNotes } from '@/services/planner-notes.service'
import { moonPhase, parseDate, sortNotes, weekNumber, weekStart, type NotebookNote, type PlannerWeek } from '@/types/planner-notes'

const auth = useAuthStore()
const dashboard = useDashboardStore()
const firstName = computed(() => auth.user?.name?.split(' ')[0] ?? 'there')

const now = new Date()
const hour = now.getHours()
const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
const leaf = {
  weekday: now.toLocaleDateString('en-GB', { weekday: 'long' }),
  day: now.getDate(),
  month: now.toLocaleDateString('en-GB', { month: 'long' }),
  year: now.getFullYear(),
  week: weekNumber(weekStart(now)),
  dayOfYear: Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 1)) / 86400000) + 1,
  moon: moonPhase(now),
  sunday: now.getDay() === 0,
}

// Today's line of the weekly planner, tickable from here.
const week = ref<PlannerWeek | null>(null), weekSaved = ref(''), weekIssue = ref('')
const todayIndex = (now.getDay() + 6) % 7
async function loadToday() {
  try { const w = await loadWeek(weekStart(now)); week.value = w; weekSaved.value = JSON.stringify(w) }
  catch { weekIssue.value = 'Today’s tasks are not available right now.' }
}
watch(week, async w => {
  if (!w || JSON.stringify(w) === weekSaved.value) return
  const snapshot = JSON.stringify(w)
  try { await saveWeek(JSON.parse(snapshot)); weekSaved.value = snapshot; weekIssue.value = '' }
  catch { weekIssue.value = 'That change was not saved. Open the planner to try again.' }
}, { deep: true })

const pinned = ref<NotebookNote[]>([])
async function loadPinned() {
  try { pinned.value = sortNotes((await loadNotes()).filter(n => n.pinned)).slice(0, 3) } catch { pinned.value = [] }
}

onMounted(async () => {
  if (!auth.isAuthenticated) return
  await Promise.all([dashboard.fetchDashboardData(), loadToday(), loadPinned()])
})

const stamp = (d: string) => parseDate(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
const excerpt = (content: string, max = 140) => content.length > max ? content.slice(0, max).trimEnd() + '…' : content
const archive = computed(() => [
  { label: 'Journal pages', count: dashboard.journalCount, to: { name: 'journal' } },
  { label: 'Trips', count: dashboard.tripCount, to: { name: 'trips' } },
  { label: 'Memories', count: dashboard.memoryCount, to: { name: 'memories' } },
  { label: 'Places', count: dashboard.placeCount, to: { name: 'trips' } },
])
</script>

<template>
  <div class="today">
    <section class="opening">
      <!-- A tear-off desk calendar leaf for today. -->
      <div class="leaf" :class="{ sunday: leaf.sunday }" aria-hidden="true">
        <div class="leaf-binding"><span></span><span></span></div>
        <p class="leaf-month">{{ leaf.month }} {{ leaf.year }}</p>
        <p class="leaf-day">{{ leaf.day }}</p>
        <p class="leaf-weekday">{{ leaf.weekday }}</p>
        <p class="leaf-almanac"><span>Week {{ leaf.week }}</span><span>Day {{ leaf.dayOfYear }}</span><span>{{ leaf.moon.mark }} {{ leaf.moon.name }}</span></p>
      </div>
      <div class="opening-copy">
        <h1>{{ greeting }}, {{ firstName }}.</h1>
        <p class="sr-only">Today is {{ leaf.weekday }}, {{ leaf.day }} {{ leaf.month }} {{ leaf.year }}.</p>
        <p class="prompt">What will you remember about today?</p>
        <div class="opening-actions">
          <RouterLink :to="{ name: 'journal.create' }" class="pen">Write today’s page</RouterLink>
          <RouterLink :to="{ name: 'trips.create' }" class="pencil">Plan a trip</RouterLink>
        </div>
      </div>
    </section>

    <div class="spread">
      <section class="pages" aria-labelledby="recent-heading">
        <div class="section-line"><h2 id="recent-heading">Recent pages</h2><RouterLink :to="{ name: 'journal' }">The whole journal</RouterLink></div>
        <p v-if="dashboard.loading" role="status" class="quiet">Finding your recent pages…</p>
        <div v-else-if="dashboard.error" class="quiet" role="alert">
          <p>Your recent pages could not be opened.</p><p class="small">{{ dashboard.error }}</p>
        </div>
        <ol v-else-if="dashboard.recentJournals.length" class="strips">
          <li v-for="(entry, i) in dashboard.recentJournals" :key="entry.id" :style="{ '--tilt': (i % 2 ? .4 : -.5) + 'deg' }">
            <RouterLink :to="{ name: 'journal.edit', params: { id: entry.id } }" class="strip">
              <time class="date-stamp" :datetime="entry.entry_date">{{ stamp(entry.entry_date) }}</time>
              <span class="strip-title">{{ entry.title }}<span v-if="entry.mood_emoji" class="mood" :title="entry.mood_label ?? ''"> {{ entry.mood_emoji }}</span></span>
              <span class="strip-text">{{ excerpt(entry.content) }}</span>
            </RouterLink>
          </li>
        </ol>
        <div v-else class="first-page">
          <p class="first-title">This journal is still waiting for its first page.</p>
          <p>Write a few lines about today. A sentence is enough to begin.</p>
          <RouterLink :to="{ name: 'journal.create' }" class="pen">Write the first page</RouterLink>
        </div>
      </section>

      <aside class="margin">
        <section class="day-list" aria-labelledby="todo-heading">
          <div class="section-line"><h2 id="todo-heading">Today’s tasks</h2><RouterLink :to="{ name: 'planner' }">The week</RouterLink></div>
          <PlannerList v-if="week" v-model="week.days[todayIndex]" :label="`Add a task for today, ${leaf.weekday}`" placeholder="Add something for today" />
          <p v-else-if="!weekIssue" class="quiet">Opening the planner…</p>
          <p v-if="weekIssue" class="quiet small">{{ weekIssue }}</p>
        </section>

        <section v-if="pinned.length" aria-labelledby="pinned-heading">
          <div class="section-line"><h2 id="pinned-heading">Pinned notes</h2><RouterLink :to="{ name: 'notes' }">All notes</RouterLink></div>
          <ul class="pinned">
            <li v-for="(n, i) in pinned" :key="n.id" :class="[n.style, n.color]" :style="{ '--tilt': (i % 2 ? 1.2 : -1) + 'deg' }">
              <RouterLink :to="{ name: 'notes' }"><b v-if="n.title">{{ n.title }}</b><span>{{ excerpt(n.body, 80) }}</span></RouterLink>
            </li>
          </ul>
        </section>

        <!-- The archive, typed on a library due-date card. -->
        <section class="library-card" aria-labelledby="archive-heading">
          <h2 id="archive-heading">Your archive</h2>
          <table>
            <tbody>
              <tr v-for="row in archive" :key="row.label"><th scope="row"><RouterLink :to="row.to">{{ row.label }}</RouterLink></th><td>{{ row.count }}</td></tr>
            </tbody>
          </table>
          <RouterLink :to="{ name: 'onthisday' }" class="look-back">See what happened on this day in other years</RouterLink>
        </section>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.today{max-width:1180px;margin:auto;padding:30px 18px 70px;color:#1f2a44}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* Opening: the calendar leaf beside the greeting. */
.opening{display:grid;grid-template-columns:auto 1fr;gap:22px;align-items:center;padding-bottom:30px;margin-bottom:28px;border-bottom:3px double #c3ab85}
.leaf{position:relative;width:128px;padding:0 0 10px;background:#fffdf3;border:1px solid #d7c7b3;text-align:center;transform:rotate(-2deg);box-shadow:3px 5px 0 -1px #efe2c6,3px 5px 0 0 #d7c7b3,6px 10px 18px -8px #2b1f1766;color-scheme:light}
.leaf::after{content:'';position:absolute;left:0;right:0;bottom:-1px;height:7px;background:radial-gradient(circle 3.5px at 50% 100%,#f5ebdd 3px,transparent 3.6px) 0 0/9px 7px repeat-x}
.leaf-binding{height:16px;background:#7b0323;display:flex;justify-content:space-around;align-items:center;padding:0 28px}
.leaf-binding span{width:8px;height:8px;border-radius:50%;background:#2b1f17;box-shadow:0 0 0 2px #d8cba6}
.leaf-month{margin:7px 0 0;font:600 13px/1.2 'Crimson Text',Georgia,serif;letter-spacing:.04em;color:#7b0323}
.leaf-day{margin:-2px 0 -6px;font:400 78px/1 'IM Fell English',Georgia,serif;color:#1f2a44;font-variant-numeric:lining-nums}
.sunday .leaf-day{color:#a8323f}
.leaf-weekday{margin:0;font:italic 16px 'Crimson Text',Georgia,serif;color:#493020}
.leaf-almanac{display:none;margin:8px 10px 0;padding-top:6px;border-top:1px solid #d7c7b3;font:12px/1.5 'Crimson Text',Georgia,serif;color:#71583e}
.leaf-almanac span{display:block}
.opening-copy h1{margin:0 0 6px;font:400 clamp(34px,6.5vw,64px)/1.02 'IM Fell English',Georgia,serif;letter-spacing:-.005em;color:#1f2a44;text-wrap:balance}
.prompt{margin:0 0 20px;font:italic 20px/1.4 'Crimson Text',Georgia,serif;color:#493020}
.opening-actions{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center}
/* "Pen" is the main action: an ink-filled label. "Pencil" is the quieter one, underlined by hand. */
.pen{display:inline-flex;align-items:center;min-height:46px;padding:10px 20px;background:#1f2a44;color:#fdfaf5;border-radius:2px;font:600 17px 'Crimson Text',Georgia,serif;box-shadow:3px 3px 0 #c99a2e}
.pen:hover{background:#2f4b7c}
.pencil{display:inline-flex;align-items:center;min-height:46px;padding:0 4px;font:600 17px 'Crimson Text',Georgia,serif;color:#7b0323;background:linear-gradient(transparent 78%,#c99a2e66 78%,#c99a2e66 92%,transparent 92%)}

.spread{display:grid;gap:34px}
.section-line{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:12px;border-bottom:1px solid #c3ab85;padding-bottom:6px}
.section-line h2{margin:0;font:400 24px/1.2 'IM Fell English',Georgia,serif;letter-spacing:0;color:#493020}
.section-line a{font:italic 16px 'Crimson Text',Georgia,serif;color:#7b0323;min-height:32px;display:inline-flex;align-items:center}
.quiet{font:italic 17px/1.6 'Crimson Text',Georgia,serif;color:#71583e;margin:8px 0}
.small{font-size:15px}

/* Recent pages: diary strips, each dated with a rubber date-stamper. */
.strips{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.strip{display:grid;grid-template-columns:auto 1fr;gap:4px 18px;padding:16px 18px;background:#fffdf3;border:1px solid #d7c7b3;transform:rotate(var(--tilt));box-shadow:0 6px 12px -10px #2b1f1766;background-image:repeating-linear-gradient(transparent 0 27px,#9fb6d633 27px 28px);background-position:0 12px;color-scheme:light}
.strip:hover{border-color:#a08b6b}
.date-stamp{grid-row:span 2;align-self:start;padding:5px 7px 4px;border:2px solid #4b4f8f;border-radius:3px;font:700 12px/1.2 'Courier Prime','Courier New',monospace;letter-spacing:.06em;color:#4b4f8f;opacity:.85;transform:rotate(-4deg);white-space:nowrap;mix-blend-mode:multiply}
.strip-title{font:400 22px/1.25 'IM Fell English',Georgia,serif;color:#1f2a44;overflow-wrap:anywhere}
.mood{font-size:18px}
.strip-text{font:17px/28px 'Crimson Text',Georgia,serif;color:#493020;overflow-wrap:anywhere}
.first-page{padding:26px 22px;background:#fffdf3;border:1px dashed #c3ab85;text-align:left}
.first-page p{margin:0 0 14px;font:18px/1.6 'Crimson Text',Georgia,serif;color:#493020}
.first-page .first-title{font:400 24px/1.3 'IM Fell English',Georgia,serif;color:#1f2a44}

.margin{display:grid;gap:30px;align-content:start}
.day-list{padding:14px 16px 16px;background:#fffdf3;border:1px solid #d7c7b3;box-shadow:0 6px 12px -10px #2b1f1766}
.day-list .section-line{border-bottom-color:#7b032366}
.pinned{color-scheme:light;list-style:none;margin:0;padding:0;display:grid;gap:12px}
.pinned li{transform:rotate(var(--tilt));--stock:#fffdf3}
.pinned .rose{--stock:#f7e1dc}.pinned .sage{--stock:#e3ead7}.pinned .sky{--stock:#dfe8f1}.pinned .ochre{--stock:#f6e3a8}
.pinned a{display:block;padding:12px 14px;background:var(--stock);border:1px solid #d7c7b3;box-shadow:1px 3px 6px #2b1f171f}
.pinned .sticky a{border:0;font-family:Caveat,cursive}
.pinned b{display:block;font:700 14px/1.4 'Courier Prime','Courier New',monospace;color:#1f2a44}
.pinned span{display:block;font:16px/1.45 'Crimson Text',Georgia,serif;color:#2f3a4f;white-space:pre-line}
.pinned .sticky span{font:20px/1.25 Caveat,cursive}

.library-card{padding:16px 18px 14px;background:#f3e7c9;border:1px solid #c3ab85;color-scheme:light;background-image:repeating-linear-gradient(transparent 0 33px,#c7505040 33px 34px);background-position:0 50px}
.library-card h2{margin:0 0 6px;text-align:center;font:700 14px/1.4 'Courier Prime','Courier New',monospace;letter-spacing:.14em;color:#1f2a44;padding-bottom:8px;border-bottom:2px solid #c75050aa}
.library-card table{width:100%;border-collapse:collapse}
.library-card th,.library-card td{padding:0;height:34px;font:15px 'Courier Prime','Courier New',monospace;color:#1f2a44;text-align:left}
.library-card td{text-align:right;font:700 20px/1 'Courier Prime','Courier New',monospace;color:#4b4f8f}
.library-card th a:hover{color:#7b0323}
.look-back{display:block;margin-top:12px;font:italic 16px/1.4 'Crimson Text',Georgia,serif;color:#7b0323}
.today :is(a,button):focus-visible{outline:2px solid #2f4b7c;outline-offset:2px}

@media(min-width:720px){
  .today{padding:42px 32px 80px}
  .opening{grid-template-columns:200px 1fr;gap:44px}
  .leaf{width:190px}
  .leaf-day{font-size:118px}
  .leaf-almanac{display:block}
}
@media(min-width:1000px){.spread{grid-template-columns:minmax(0,1.6fr) minmax(280px,1fr);gap:48px}}
@media(max-width:420px){.opening{grid-template-columns:1fr}.leaf{width:200px;transform:rotate(-1.5deg)}.leaf-almanac{display:block}}
</style>

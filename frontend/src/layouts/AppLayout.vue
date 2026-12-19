<template>
  <!-- The app is a ring binder lying on a leather desk; each section is a coloured divider tab. -->
  <div class="desk" :style="{ '--section': activeTab?.paper ?? '#d8cba6' }">
    <div v-if="journalEditor" class="journal-brand"><RouterLink to="/journal" aria-label="Cronevia journal">Cronevia<span aria-hidden="true">.</span></RouterLink><span>Your days, kept close.</span></div>

    <div v-else class="binder" :class="{ flush: fullBleed }">
      <header role="banner" class="binder-head">
        <nav aria-label="Main navigation">
          <div class="masthead">
            <RouterLink :to="{ name: 'home' }" class="letterhead-mark">Cronevia</RouterLink>
            <p class="folio" aria-hidden="true">{{ activeTab?.label ?? 'Home' }}</p>
            <div class="tools">
              <RouterLink to="/search" class="tool" aria-label="Search">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5" stroke-linecap="round"/></svg>
              </RouterLink>
              <div class="relative" ref="profileDropdownRef">
                <button type="button" class="tool avatar" :aria-expanded="profileDropdownOpen" aria-haspopup="true" :aria-label="`${userInitial} profile menu`" @click="profileDropdownOpen = !profileDropdownOpen">
                  <UserAvatar :profile="auth.profile" :size="36"/>
                </button>
                <Transition name="slip">
                  <div v-if="profileDropdownOpen" class="account-slip">
                    <RouterLink to="/profile" @click="profileDropdownOpen = false">Profile</RouterLink>
                    <RouterLink to="/settings" @click="profileDropdownOpen = false">Settings</RouterLink>
                    <RouterLink v-if="auth.isSuperAdmin" to="/admin" @click="profileDropdownOpen = false">Admin</RouterLink>
                    <button type="button" @click="handleSignOut">Sign out</button>
                  </div>
                </Transition>
              </div>
            </div>
          </div>
          <ul ref="dividers" class="dividers">
            <li v-for="tab in tabs" :key="tab.path" :style="{ '--paper': tab.paper }">
              <RouterLink :to="tab.path" :aria-current="isActiveRoute(tab.path) ? 'page' : undefined">{{ tab.label }}</RouterLink>
            </li>
          </ul>
        </nav>
      </header>
      <main class="sheet">
        <span class="punches" aria-hidden="true"></span>
        <RouterView :key="$route.fullPath" />
      </main>
    </div>

    <main v-if="journalEditor" class="editor-desk">
      <RouterView :key="$route.fullPath" />
    </main>
  </div>
</template>

<script setup lang="ts">
import UserAvatar from '@/components/shared/UserAvatar.vue'
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { RouterLink, RouterView, useRouter, useRoute } from 'vue-router'
import { onClickOutside } from '@vueuse/core'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
// A tracker is a full notebook of its own: it gets the whole width, with the dividers along the top.
const fullBleed = computed(() => route.name === 'trackers.show')
const journalEditor = computed(() => ['journal.create','journal.edit','memories.create','memories.show','memories.edit','trips.create','trips.edit','trips.show'].includes(String(route.name)))

const profileDropdownOpen = ref(false)
const profileDropdownRef = ref<HTMLElement | null>(null)

// Each section is a divider cut from its own colour of card stock.
const tabs = [
  { path: '/journal', label: 'Journal', paper: '#e6c98a' },
  { path: '/planner', label: 'Planner', paper: '#bccaa6' },
  { path: '/notes', label: 'Notes', paper: '#b3c4d6' },
  { path: '/trips', label: 'Trips', paper: '#dfae8f' },
  { path: '/memories', label: 'Memories', paper: '#d3b8c9' },
  { path: '/trackers', label: 'Trackers', paper: '#a9cbc5' },
  { path: '/take-me-back', label: 'Timeline', paper: '#d9cca3' },
  { path: '/capsules', label: 'Capsules', paper: '#c2bbd8' },
  { path: '/letters', label: 'Letters', paper: '#e0aea8' },
  { path: '/on-this-day', label: 'On this day', paper: '#cfbea2' },
]

const userInitial = computed(() => (auth.user?.name || auth.user?.email || 'U').charAt(0).toUpperCase())
function isActiveRoute(path: string) { return route.path === path || route.path.startsWith(path + '/') }
const activeTab = computed(() => tabs.find(t => isActiveRoute(t.path)))

async function handleSignOut() {
  profileDropdownOpen.value = false
  await auth.logout()
  await router.push('/login')
}
watch(route, () => { profileDropdownOpen.value = false; void nextTick(showActiveTab) })
const dividers = ref<HTMLElement | null>(null)
function showActiveTab() { dividers.value?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }
onMounted(() => void nextTick(showActiveTab))
onClickOutside(profileDropdownRef, () => { profileDropdownOpen.value = false })
</script>

<style scoped>
/* Desk: dark oiled leather with a soft lamp glow. Stays dark in every theme except light. */
.desk{min-height:100dvh;background-color:#2b1f17;background-image:radial-gradient(ellipse 70% 55% at 50% 0%,#5a412e88,transparent 70%),radial-gradient(#00000022 1px,transparent 1.2px),radial-gradient(#ffffff08 1px,transparent 1.2px);background-size:auto,5px 5px,7px 7px;background-position:0 0,0 0,2px 3px;padding:0 0 28px}
:global(:root[data-theme="light"]) .desk{background-color:#e8e4dd;background-image:none}

.binder{--bw:min(1340px,100% - 28px);width:var(--bw);margin:0 auto;position:relative;padding-top:14px}

/* Masthead: printed across the top of the sheet. */
.binder-head{position:relative;z-index:30}
.masthead{position:relative;display:flex;align-items:center;gap:14px;min-height:68px;padding:10px 16px 8px 46px;background:#fdfaf5;border-radius:3px 3px 0 0;border-bottom:3px double #c3ab85}
.letterhead-mark{font:400 30px/1 'IM Fell English',Georgia,serif;color:#7b0323;letter-spacing:.01em;display:inline-flex;align-items:baseline}
.letterhead-mark::after{content:'';width:6px;height:6px;border-radius:50%;background:var(--section);margin-left:4px;box-shadow:0 0 0 1px #00000026}
.folio{display:block;margin:0 auto 0 6px;padding-left:14px;border-left:1px solid #c3ab85;font:italic 17px 'Crimson Text',Georgia,serif;color:#71583e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tools{display:flex;align-items:center;gap:4px;margin-left:auto}
.tool{display:grid;place-items:center;min-width:44px;min-height:44px;border:0;background:transparent;color:#6b4423;border-radius:50%;cursor:pointer}
.tool svg{width:21px;height:21px}
.tool:hover{color:#7b0323}
.account-slip{position:absolute;right:0;top:calc(100% + 8px);z-index:60;width:190px;padding:8px 0;background:#fffdf3;border:1px solid #c3ab85;box-shadow:3px 6px 14px #2b1f1733;transform:rotate(-1deg);background-image:repeating-linear-gradient(transparent 0 31px,#9fb6d655 31px 32px);background-position:0 7px}
.account-slip a,.account-slip button{display:block;width:100%;text-align:left;padding:6px 18px;min-height:32px;border:0;background:transparent;font:17px 'Crimson Text',Georgia,serif;color:#1f2a44;cursor:pointer}
.account-slip :is(a,button):hover{color:#7b0323}
.slip-enter-active,.slip-leave-active{transition:opacity .12s,transform .12s}.slip-enter-from,.slip-leave-to{opacity:0;transform:rotate(-1deg) translateY(-4px)}

/* Dividers along the top edge on small screens: a scrollable row of folder tabs. */
.dividers{list-style:none;margin:0;padding:8px 6px 0 40px;display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;order:-1}
.dividers::-webkit-scrollbar{display:none}
.dividers li{flex:0 0 auto}
.dividers a{color-scheme:light;display:block;padding:9px 14px 7px;min-height:40px;background:var(--paper);border-radius:7px 7px 0 0;font:500 16px/1.4 'Crimson Text',Georgia,serif;color:#1f2a44;box-shadow:inset 0 -6px 6px -6px #00000040;filter:saturate(.8) brightness(.9);transition:filter .15s,transform .15s;transform:translateY(5px)}
.dividers a:hover{filter:none;transform:translateY(2px)}
.dividers a[aria-current=page]{filter:none;transform:none;box-shadow:none;font-weight:600}
.binder-head nav{display:flex;flex-direction:column}

/* The sheet: punched for the rings, tinted along its edge by the open section. */
.sheet{position:relative;display:block;min-height:calc(100dvh - 140px);background:#f5ebdd;border-radius:0 0 3px 3px;box-shadow:0 1px 0 #e5d4bb,0 2px 0 #f5ebdd,0 3px 0 #d7c7b3,0 4px 0 #f5ebdd,0 5px 0 #d7c7b3,0 22px 40px -12px #00000080;border-top:5px solid var(--section);overflow-x:clip;padding-left:30px}
.punches{position:absolute;left:9px;top:0;bottom:0;width:14px;pointer-events:none;background:radial-gradient(circle 6px at 7px 7px,#2b1f17 5.4px,#c3ab85 6px,transparent 6.6px) 0 34px/14px 120px repeat-y}
:global(:root[data-theme="light"]) .punches{background:radial-gradient(circle 6px at 7px 7px,#e8e4dd 5.4px,#d0c8bc 6px,transparent 6.6px) 0 34px/14px 120px repeat-y}
.masthead::before{content:'';position:absolute;left:9px;top:50%;width:14px;height:14px;margin-top:-7px;border-radius:50%;background:#2b1f17;box-shadow:0 0 0 1px #c3ab85}
:global(:root[data-theme="light"]) .masthead::before{background:#e8e4dd}

/* Wide screens: dividers stand out of the binder's right edge and stay in reach while you scroll. */
@media(max-width:479px){.folio{display:none}.masthead{gap:8px}}
@media(min-width:1180px){
  .binder:not(.flush){--bw:min(1340px,100% - 150px);margin-left:calc((100% - var(--bw)) / 2 - 24px);padding-top:22px}
  .binder:not(.flush) .masthead{padding-left:58px;min-height:76px}
  .binder:not(.flush) .masthead::before{left:16px;width:16px;height:16px;margin-top:-8px}
  .binder:not(.flush) .sheet{padding-left:44px}
  .binder:not(.flush) .punches{left:16px;width:16px;background-size:16px 140px;background-image:radial-gradient(circle 7px at 8px 8px,#2b1f17 6.3px,#c3ab85 7px,transparent 7.6px)}
  .binder:not(.flush) .dividers{position:fixed;z-index:20;top:104px;left:calc(50% + var(--bw) / 2 - 24px);flex-direction:column;gap:3px;padding:0 12px 12px 0;max-height:calc(100dvh - 116px);overflow-y:auto;overflow-x:visible;order:0}
  .binder:not(.flush) .dividers a{writing-mode:vertical-rl;padding:12px 7px 11px 8px;min-height:0;min-width:38px;border-radius:0 8px 8px 0;transform:translateX(-6px);box-shadow:inset 6px 0 6px -6px #00000050;font-size:14.5px;letter-spacing:.02em}
  .binder:not(.flush) .dividers a:hover{transform:translateX(-2px)}
  .binder:not(.flush) .dividers a[aria-current=page]{transform:translateX(0);padding-right:12px;box-shadow:none}
}
.binder.flush{--bw:100%;padding-top:0}
.flush :is(.masthead,.sheet){border-radius:0}
.flush .sheet{padding-left:0;box-shadow:none}
.flush :is(.punches,.masthead::before){display:none}
.flush .masthead{padding-left:18px}
.flush .dividers{padding-left:12px}
.binder :is(a,button):focus-visible{outline:2px solid #2f4b7c;outline-offset:2px}
@media(prefers-reduced-motion:reduce){.dividers a{transition:none}}

.editor-desk{min-height:100dvh;background:#f5ebdd}
.journal-brand{height:58px;padding:0 38px;display:flex;align-items:center;justify-content:space-between;background:#2b1f17;border-bottom:4px solid var(--section)}.journal-brand a{font:400 27px 'IM Fell English',Georgia,serif;color:#f3e6cc;letter-spacing:.01em}.journal-brand a span{color:#bccaa6}.journal-brand>span{font:18px 'Caveat',cursive;color:#cdb79a}
:global(:root[data-theme="light"]) .journal-brand{background:#fdfaf5}
:global(:root[data-theme="light"]) .journal-brand a{color:#7b0323}
@media(max-width:767px){.journal-brand{height:52px;padding:0 18px}.journal-brand a{font-size:23px}}
@media(max-width:959px){.journal-brand{display:none}}
</style>

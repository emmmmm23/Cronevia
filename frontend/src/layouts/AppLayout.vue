<template>
  <div class="desk" :style="{ '--section': activeTab?.paper ?? '#d8cba6' }">
    <div v-if="journalEditor" class="journal-brand"><RouterLink to="/journal" aria-label="Cronevia journal">Cronevia<span aria-hidden="true">.</span></RouterLink><span>Your days, kept close.</span></div>

    <div v-else class="binder">
      <header role="banner" class="binder-head">
        <nav aria-label="Main navigation">
          <div class="masthead">
            <RouterLink :to="{ name: 'home' }" class="letterhead-mark">Cronevia</RouterLink>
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
            <li v-for="tab in tabs" :key="tab.path">
              <RouterLink :to="tab.path" :aria-current="isActiveRoute(tab.path) ? 'page' : undefined">{{ tab.label }}</RouterLink>
            </li>
          </ul>
        </nav>
      </header>
      <main class="sheet">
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
const journalEditor = computed(() => ['journal.create','journal.edit','memories.create','memories.show','memories.edit','trips.create','trips.edit','trips.show'].includes(String(route.name)))

const profileDropdownOpen = ref(false)
const profileDropdownRef = ref<HTMLElement | null>(null)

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
function showActiveTab() { const row=dividers.value, link=row?.querySelector<HTMLElement>('[aria-current=page]'); if(row && link && row.scrollWidth>row.clientWidth) row.scrollLeft += link.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth-link.offsetWidth)/2 }
onMounted(() => void nextTick(showActiveTab))
onClickOutside(profileDropdownRef, () => { profileDropdownOpen.value = false })
</script>

<style scoped>
.desk{min-height:100dvh;background:#f8f5ef;color:#3d322b}
.binder-head{position:relative;z-index:30;background:#fdfaf5;border-bottom:1px solid #c3ab8555}
nav{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;max-width:1480px;padding:0 clamp(20px,4vw,68px);margin:auto;gap:clamp(18px,3vw,48px)}
.masthead{display:contents}
.letterhead-mark{font:400 30px/1 'IM Fell English',Georgia,serif;color:#673b27}
.letterhead-mark:after{content:'.';color:#ac603d}
.dividers{grid-column:2;grid-row:1;display:flex;align-items:stretch;justify-content:center;gap:clamp(14px,1.55vw,28px);list-style:none;margin:0;padding:0;overflow-x:auto;scrollbar-width:thin}
.dividers li{flex:none}
.dividers a{display:flex;align-items:center;position:relative;min-height:76px;white-space:nowrap;color:#67594d;font:500 14px system-ui,sans-serif}
.dividers a:hover,.dividers a[aria-current]{color:#853d28}
.dividers a[aria-current]{font-weight:650}
.dividers a[aria-current]::after{content:'';height:3px;position:absolute;inset:auto 0 0;background:currentColor;border-radius:2px}
.tools{grid-column:3;grid-row:1}
.binder :is(a,button):focus-visible{outline:2px solid currentColor;outline-offset:-3px}
.sheet{min-height:calc(100dvh - 77px)}
@media(max-width:1260px){
 nav{grid-template-columns:1fr auto;gap:0;padding:0}
 .letterhead-mark{padding:17px 22px;justify-self:start;font-size:27px}
 .tools{grid-column:2;margin-right:16px}
 .dividers{grid-column:1/-1;grid-row:2;justify-content:safe center;padding:0 22px;gap:24px;scrollbar-width:none;border-top:1px solid #bbaa912d}
 .dividers a{min-height:46px}
}
.tools{display:flex;align-items:center;gap:4px;margin-left:auto}
.tool{display:grid;place-items:center;min-width:44px;min-height:44px;border:0;background:transparent;color:#6b4423;border-radius:50%;cursor:pointer}
.tool svg{width:21px;height:21px}
.tool:hover{color:#7b0323}
.account-slip{position:absolute;right:0;top:calc(100% + 8px);z-index:60;width:190px;padding:8px 0;background:#fffdf3;border:1px solid #c3ab85;box-shadow:3px 6px 14px #2b1f1733;transform:rotate(-1deg);background-image:repeating-linear-gradient(transparent 0 31px,#9fb6d655 31px 32px);background-position:0 7px}
.account-slip a,.account-slip button{display:block;width:100%;text-align:left;padding:6px 18px;min-height:44px;border:0;background:transparent;font:17px 'Crimson Text',Georgia,serif;color:#1f2a44;cursor:pointer}
.account-slip :is(a,button):hover{color:#7b0323}
.slip-enter-active,.slip-leave-active{transition:opacity .12s,transform .12s}.slip-enter-from,.slip-leave-to{opacity:0;transform:rotate(-1deg) translateY(-4px)}

.editor-desk{min-height:100dvh;background:#f5ebdd}
.journal-brand{height:58px;padding:0 38px;display:flex;align-items:center;justify-content:space-between;background:#2b1f17;border-bottom:4px solid var(--section)}.journal-brand a{font:400 27px 'IM Fell English',Georgia,serif;color:#f3e6cc;letter-spacing:.01em}.journal-brand a span{color:#bccaa6}.journal-brand>span{font:18px 'Caveat',cursive;color:#cdb79a}
:global(:root[data-theme="light"]) .journal-brand{background:#fdfaf5}
:global(:root[data-theme="light"]) .journal-brand a{color:#7b0323}
@media(max-width:767px){.journal-brand{height:52px;padding:0 18px}.journal-brand a{font-size:23px}}
@media(max-width:959px){.journal-brand{display:none}}
</style>

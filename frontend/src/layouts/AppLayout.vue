<template>
  <div class="desk" :style="{ '--section': activeTab?.paper ?? '#d8cba6' }">
    <div v-if="journalEditor" v-show="!String(route.name).startsWith('journal.')" class="journal-brand"><RouterLink to="/journal" aria-label="Cronevia journal">Cronevia<span aria-hidden="true">.</span></RouterLink><span>Your days, kept close.</span></div>

    <div v-else class="binder">
      <header role="banner" class="binder-head">
        <nav aria-label="Main navigation">
          <div class="masthead">
            <RouterLink :to="{ name: 'home' }" class="letterhead-mark">Cronevia</RouterLink>
            <ul class="primary">
              <li v-for="tab in primary" :key="tab.path">
                <RouterLink :to="tab.path" :aria-current="isActiveRoute(tab.path) ? 'page' : undefined">{{ tab.label }}</RouterLink>
              </li>
              <li ref="moreRoot" class="more" @keydown.esc.stop="dismissMore" @focusout="leaveMore">
                <button ref="moreButton" type="button" aria-controls="more-links" :aria-expanded="moreOpen"
                  :class="{ current: activeTab?.group }" @click="moreOpen = !moreOpen">
                  More
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </button>
                <div v-show="moreOpen" id="more-links" ref="panel" class="index-panel">
                  <div v-for="group in groups" :key="group.title">
                    <h2>{{ group.title }}</h2>
                    <RouterLink v-for="tab in group.links" :key="tab.path" :to="tab.path"
                      :aria-current="isActiveRoute(tab.path) ? 'page' : undefined" @click="moreOpen = false">
                      {{ tab.label }}
                    </RouterLink>
                  </div>
                </div>
              </li>
            </ul>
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
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { animate } from 'animejs'
import { RouterLink, RouterView, useRouter, useRoute } from 'vue-router'
import { onClickOutside } from '@vueuse/core'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const journalEditor = computed(() => ['journal.create','journal.edit','memories.create','memories.show','memories.edit','trips.create','trips.edit','trips.show'].includes(String(route.name)))

const profileDropdownOpen = ref(false)
const profileDropdownRef = ref<HTMLElement | null>(null)

const tabs: { path: string; label: string; paper: string; group?: string }[] = [
  { path: '/journal', label: 'Journal', paper: '#e6c98a' },
  { path: '/notes', label: 'Notes', paper: '#b3c4d6' },
  { path: '/planner', label: 'Planner', paper: '#bccaa6' },
  { path: '/trips', label: 'Trips', group: 'Plan', paper: '#dfae8f' },
  { path: '/memories', label: 'Memories', group: 'Revisit', paper: '#d3b8c9' },
  { path: '/trackers', label: 'Trackers', group: 'Plan', paper: '#a9cbc5' },
  { path: '/take-me-back', label: 'Timeline', group: 'Revisit', paper: '#d9cca3' },
  { path: '/capsules', label: 'Capsules', group: 'Write', paper: '#c2bbd8' },
  { path: '/letters', label: 'Letters', group: 'Write', paper: '#e0aea8' },
  { path: '/on-this-day', label: 'On this day', group: 'Revisit', paper: '#cfbea2' },
]

const userInitial = computed(() => (auth.user?.name || auth.user?.email || 'U').charAt(0).toUpperCase())
function isActiveRoute(path: string) { return route.path === path || route.path.startsWith(path + '/') }
const activeTab = computed(() => tabs.find(t => isActiveRoute(t.path)))

async function handleSignOut() {
  profileDropdownOpen.value = false
  await auth.logout()
  await router.push('/login')
}
const primary = tabs.filter(tab => !tab.group)
const groups = ['Write', 'Plan', 'Revisit'].map(title => ({
  title, links: tabs.filter(tab => tab.group === title),
}))
const moreRoot = ref<HTMLElement | null>(null)
const moreButton = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const moreOpen = ref(false)
function dismissMore() {
  moreOpen.value = false
  moreButton.value?.focus()
}
function leaveMore(event: FocusEvent) {
  if (event.relatedTarget instanceof Node && !moreRoot.value?.contains(event.relatedTarget)) moreOpen.value = false
}
let reveal: ReturnType<typeof animate> | undefined
watch(moreOpen, open => {
  reveal?.revert()
  reveal = undefined
  if (!open || !panel.value) return
  profileDropdownOpen.value = false
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    reveal = animate(panel.value, { opacity: [0, 1], y: [-5, 0], duration: 170, ease: 'outCubic' })
  }
}, { flush: 'post' })
onBeforeUnmount(() => reveal?.revert())
watch(route, () => { profileDropdownOpen.value = false; moreOpen.value = false })
onClickOutside(moreRoot, () => { moreOpen.value = false })
onClickOutside(profileDropdownRef, () => { profileDropdownOpen.value = false })
</script>

<style scoped>
.desk{min-height:100dvh;background:#f8f5ef;color:#3d322b}
.binder-head{position:relative;z-index:30;background:#fdfaf5;border-bottom:1px solid #c3ab8555}
nav{position:relative;display:flex;align-items:center;max-width:1480px;padding:0 clamp(20px,4vw,68px);margin:auto;gap:clamp(24px,3vw,46px)}
.masthead{display:contents}
.letterhead-mark{font:400 29px/1 'IM Fell English',Georgia,serif;color:#7b0323;padding-right:clamp(24px,3vw,46px);border-right:1px solid #bda78977}
.letterhead-mark:after{content:'.';color:#ac603d}
.primary{display:flex;align-items:center;gap:clamp(16px,2.4vw,36px);list-style:none;margin:0;padding:0}
.primary>li>a,.more button{display:flex;align-items:center;justify-content:center;position:relative;min-width:44px;min-height:68px;color:#67594d;font:500 15px system-ui,sans-serif;cursor:pointer}
.more{position:relative}
.more button{gap:6px;border:0;background:transparent;padding:0}
.more button[aria-expanded=true] svg{transform:rotate(180deg)}
.primary :is(a,button):hover,.primary [aria-current],.more button:is(.current,[aria-expanded=true]){color:#7b0323}
.primary>li>a[aria-current],.more button.current{font-weight:650}
.primary>li>a[aria-current]::after,.more button.current::after{content:'';position:absolute;bottom:12px;width:100%;height:3px;border-radius:80% 25% 65% 20%;transform:rotate(-2deg);background:currentColor}
.index-panel{position:absolute;top:calc(100% - 3px);left:-252px;width:460px;display:grid;grid-template-columns:repeat(3,1fr);padding:20px 14px 12px;background:#fdfaf5;border:1px solid #bda78977;border-radius:10px;box-shadow:0 12px 32px #27190c22;max-height:calc(100dvh - 116px);overflow:auto}
.index-panel h2{margin:0 12px 6px;padding-bottom:8px;border-bottom:1px solid #bda78966;font:italic 19px/1.2 Georgia,serif;color:#7b0323}
.index-panel a{display:flex;align-items:center;min-height:44px;padding:0 12px;font:500 14px system-ui,sans-serif;border-radius:5px}
.index-panel a:is(:hover,[aria-current],:focus-visible){background:#bda78930}
.index-panel a[aria-current]{font-weight:700}
.binder :is(a,button):focus-visible{outline:2px solid currentColor;outline-offset:-3px}
.sheet{min-height:calc(100dvh - 69px)}
@media(max-width:760px){
 nav{display:grid;grid-template-columns:1fr auto;gap:0;padding:0 16px}
 .letterhead-mark{font-size:26px;padding:14px 0;border:none;justify-self:start}
 .tools{grid-column:2;grid-row:1}
 .primary{grid-column:1/-1;grid-row:2;justify-content:space-between;gap:0;max-width:440px;width:100%;margin:auto}
 .primary>li>a,.more button{min-height:46px;font-size:14px}
 .primary>li>a[aria-current]::after,.more button.current::after{bottom:4px}
 .more{position:static}
 .index-panel{inset:100% 8px auto;width:auto;max-width:460px;margin:auto;padding:16px 6px 8px;grid-template-columns:1fr 1fr 1.25fr}
 .index-panel h2{margin-inline:6px;font-size:17px}
 .index-panel a{font-size:13px;padding:0 6px}
 .sheet{min-height:calc(100dvh - 101px)}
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

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import '@/styles/admin-office.css'

const links = [
  { to: '/admin', label: 'Dashboard', icon: 'M4 5h16v14H4zM4 10h16M10 10v9' },
  { to: '/admin/users', label: 'Users', icon: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20q0-6 6-6t6 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5q3 1 3 5.5' },
  { to: '/admin/activity', label: 'Activity Logs', icon: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4' },
  { to: '/admin/settings', label: 'Settings', icon: 'M4 7h8M16 7h4M4 17h4M12 17h8M14 4.5v5M10 14.5v5' },
  { to: '/admin/system', label: 'System Status', icon: 'M3 12h4l3-7 4 14 3-7h4' },
  { to: '/admin/profile', label: 'My Profile', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21q0-7 7.5-7t7.5 7' },
  { to: '/admin/security', label: 'Security', icon: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3' },
]
const route = useRoute()
const isHere = (to: string) => route.path === to || (to !== '/admin' && route.path.startsWith(to + '/'))
const strip = ref<HTMLElement>()
// On phones the links are one scrolling row; keep the open page in view.
onMounted(() => nextTick(() => {
  const here = strip.value?.querySelector<HTMLElement>('.here')
  if (strip.value && here) strip.value.scrollLeft = here.offsetLeft - 16
}))
</script>

<template>
  <div class="office">
    <nav class="office-nav" aria-label="Admin">
      <p>Admin office</p>
      <div ref="strip">
        <RouterLink v-for="link in links" :key="link.to" :to="link.to"
          :class="{ here: isHere(link.to) }">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="link.icon" /></svg>{{ link.label }}
        </RouterLink>
      </div>
    </nav>
    <div><RouterView /></div>
  </div>
</template>

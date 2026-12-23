<script setup lang="ts">
import { computed, ref, shallowRef, onMounted } from 'vue'
import { getDashboardStats, getRecentActivity, type DashboardStats } from '@/services/admin'
import type { Database } from '@/types/database.types'

type AuditLog = Database['public']['Tables']['audit_logs']['Row']

const loading = ref(true)
const error = ref('')

const stats = ref<DashboardStats>({
  users: {
    total: 0,
    active: 0,
    suspended: 0,
    newThisMonth: 0,
  },
  content: {
    journalEntries: 0,
    trips: 0,
    memories: 0,
    photos: 0,
  },
  system: {
    databaseStatus: 'unknown',
    authStatus: 'unknown',
    storageStatus: 'unknown',
  },
})

const people = computed(() => [
  ['Total Users', stats.value.users.total],
  ['Active Users', stats.value.users.active],
  ['Suspended Users', stats.value.users.suspended],
  ['New This Month', stats.value.users.newThisMonth],
])
const kept = computed(() => [
  ['Journal Entries', stats.value.content.journalEntries],
  ['Trips', stats.value.content.trips],
  ['Memories', stats.value.content.memories],
  ['Photos', stats.value.content.photos],
])
const services = computed(() => [
  ['Authentication', stats.value.system.authStatus],
  ['Database', stats.value.system.databaseStatus],
  ['Storage', stats.value.system.storageStatus],
])

const recentActivity = shallowRef<AuditLog[]>([])

async function loadDashboard() {
  try {
    loading.value = true
    error.value = ''

    // Load statistics
    const dashboardStats = await getDashboardStats()
    stats.value = dashboardStats

    // Load recent activity
    const { activities, error: activityError } = await getRecentActivity(5)
    if (activityError) {
      console.error('Failed to load activity:', activityError)
    } else {
      recentActivity.value = activities
    }
  } catch (err: any) {
    console.error('Dashboard load error:', err)
    error.value = err.message || 'Failed to load dashboard'
  } finally {
    loading.value = false
  }
}

function getStatusClass(status: string): string {
  const statusMap: Record<string, string> = {
    connected: 'good',
    operational: 'good',
    disconnected: 'bad',
    down: 'bad',
    degraded: 'warn',
    unknown: '',
  }
  return statusMap[status] || ''
}

function getStatusLabel(status: string): string {
  const labelMap: Record<string, string> = {
    connected: 'Connected',
    operational: 'Operational',
    disconnected: 'Disconnected',
    down: 'Down',
    degraded: 'Degraded',
    unknown: 'Unknown',
  }
  return labelMap[status] || 'Unknown'
}

function formatAction(action: string): string {
  return action
    .split('_')
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ')
}

function formatTime(timestamp: string): string {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`

  return date.toLocaleDateString()
}

onMounted(() => {
  loadDashboard()
})
</script>

<template>
  <div>
    <header class="page-header"><div><h1>Dashboard</h1><p class="subtitle">Overview of your Cronevia platform</p></div></header>
    <p v-if="loading" class="quiet" role="status">Loading dashboard…</p>
    <div v-else-if="error" class="problem" role="alert"><p>{{ error }}</p><button class="act" @click="loadDashboard">Retry</button></div>
    <template v-else>
      <div class="columns">
        <section class="record"><h2>People</h2><dl class="lines figures"><div v-for="[label, value] in people" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl></section>
        <section class="record"><h2>Pages kept</h2><dl class="lines figures"><div v-for="[label, value] in kept" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl></section>
      </div>
      <div class="columns">
        <section class="record">
          <div class="record-head"><h2>Recent Activity</h2><RouterLink class="link" to="/admin/activity">View all</RouterLink></div>
          <p v-if="!recentActivity.length" class="quiet">No recent activity</p>
          <ul v-else class="entries"><li v-for="activity in recentActivity" :key="activity.id" class="record-head"><strong>{{ formatAction(activity.action) }}</strong><time :datetime="activity.created_at">{{ formatTime(activity.created_at) }}</time></li></ul>
        </section>
        <section class="record">
          <div class="record-head"><h2>System Status</h2><RouterLink class="link" to="/admin/system">Details</RouterLink></div>
          <dl class="lines">
            <div><dt>Application</dt><dd class="mark good">Online</dd></div>
            <div v-for="[label, state] in services" :key="label"><dt>{{ label }}</dt><dd class="mark" :class="getStatusClass(state)">{{ getStatusLabel(state) }}</dd></div>
          </dl>
        </section>
      </div>
    </template>
  </div>
</template>

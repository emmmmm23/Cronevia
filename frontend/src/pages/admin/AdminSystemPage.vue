<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { getSystemStatus, type SystemStatus } from '@/services/admin'

const loading = ref(true)
const lastChecked = ref('')

const status = ref<SystemStatus>({
  database: { status: 'unknown' },
  authentication: { status: 'unknown' },
  storage: { status: 'unknown' },
})

const environment = computed(() => {
  return import.meta.env.MODE === 'production' ? 'Production' : 'Development'
})

const overallStatusClass = computed(() => {
  const statuses = [
    status.value.database.status,
    status.value.authentication.status,
    status.value.storage.status,
  ]

  if (statuses.some((s) => s === 'down' || s === 'disconnected')) {
    return 'bad'
  }
  if (statuses.some((s) => s === 'degraded')) {
    return 'warn'
  }
  if (statuses.every((s) => s === 'operational' || s === 'connected')) {
    return 'good'
  }
  return ''
})

const overallStatusText = computed(() => {
  const statusClass = overallStatusClass.value
  if (statusClass === 'good') return 'All Systems Operational'
  if (statusClass === 'warn') return 'Some Services Degraded'
  if (statusClass === 'bad') return 'System Issues Detected'
  return 'Status Unknown'
})

const services = computed(() => [
  { name: 'Database', ...status.value.database },
  { name: 'Authentication', ...status.value.authentication, responseTime: undefined },
  { name: 'Storage', ...status.value.storage, responseTime: undefined },
])
const facts = computed(() => [
  ['Platform', 'Cronevia'],
  ['Version', '1.0.0'],
  ['Environment', environment.value],
  ['Database Provider', 'Supabase PostgreSQL'],
  ['Auth Provider', 'Supabase Auth'],
  ['Storage Provider', 'Supabase Storage'],
])

async function loadStatus() {
  try {
    loading.value = true
    status.value = await getSystemStatus()
    lastChecked.value = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch (err) {
    console.error('Load status error:', err)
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

onMounted(() => {
  loadStatus()
})
</script>

<template>
  <div>
    <header class="page-header"><div><h1>System Status</h1><p class="subtitle">Platform health and service status</p></div><button class="act-quiet" :disabled="loading" @click="loadStatus">Refresh</button></header>
    <p v-if="loading" class="quiet" role="status">Checking system status…</p>
    <template v-else>
      <section class="record">
        <div class="record-head"><h2>{{ overallStatusText }}</h2><p class="mono">Last checked: {{ lastChecked }}</p></div>
        <dl class="lines">
          <div v-for="service in services" :key="service.name"><dt>{{ service.name }}<small v-if="service.responseTime"> (response time {{ service.responseTime }}ms)</small></dt><dd class="mark" :class="getStatusClass(service.status)">{{ getStatusLabel(service.status) }}</dd></div>
          <div><dt>Application</dt><dd class="mark good">Online</dd></div>
        </dl>
      </section>
      <section class="record"><h2>System Information</h2><dl class="lines"><div v-for="[label, value] in facts" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl></section>
    </template>
  </div>
</template>

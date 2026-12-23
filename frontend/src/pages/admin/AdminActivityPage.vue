<script setup lang="ts">
import { ref, shallowRef, reactive, onMounted } from 'vue'
import { getActivityLogs } from '@/services/admin'
import type { Database } from '@/types/database.types'

type AuditLog = Database['public']['Tables']['audit_logs']['Row']

const loading = ref(true)
const error = ref('')
const logs = shallowRef<AuditLog[]>([])
const totalLogs = ref(0)
const currentPage = ref(1)
const totalPages = ref(1)

const filters = reactive({
  action: '',
  startDate: '',
  endDate: '',
})

async function loadLogs() {
  try {
    loading.value = true
    error.value = ''

    const result = await getActivityLogs({
      action: filters.action || undefined,
      startDate: filters.startDate || undefined,
      endDate: filters.endDate || undefined,
      page: currentPage.value,
      perPage: 50,
    })

    if (result.error) {
      error.value = result.error
    } else {
      logs.value = result.logs
      totalLogs.value = result.total
      totalPages.value = result.totalPages || 1
    }
  } catch (err: any) {
    console.error('Load logs error:', err)
    error.value = err.message || 'Failed to load activity logs'
  } finally {
    loading.value = false
  }
}

function clearFilters() {
  filters.action = ''
  filters.startDate = ''
  filters.endDate = ''
  currentPage.value = 1
  loadLogs()
}

function changePage(page: number) {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    loadLogs()
  }
}

function formatAction(action: string): string {
  return action
    .split('_')
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ')
}

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp)
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

onMounted(() => {
  loadLogs()
})
</script>

<template>
  <div>
    <header class="page-header"><div><h1>Activity Logs</h1><p class="subtitle">Administrative actions and security events</p></div></header>
    <div class="filters">
      <label>Action Type<select v-model="filters.action" @change="loadLogs"><option value="">All Actions</option><option value="USER_SUSPENDED">User Suspended</option><option value="USER_REACTIVATED">User Reactivated</option><option value="USER_DELETED">User Deleted</option><option value="SYSTEM_SETTINGS_UPDATED">Settings Updated</option><option value="FEATURE_ENABLED">Feature Enabled</option><option value="FEATURE_DISABLED">Feature Disabled</option><option value="SUPER_ADMIN_CREATED">Super Admin Created</option></select></label>
      <label>Start Date<input v-model="filters.startDate" type="date" @change="loadLogs" /></label>
      <label>End Date<input v-model="filters.endDate" type="date" @change="loadLogs" /></label>
      <button class="act-quiet" @click="clearFilters">Clear Filters</button>
    </div>
    <p v-if="loading" class="quiet" role="status">Loading activity logs…</p>
    <div v-else-if="error" class="problem" role="alert"><p>{{ error }}</p><button class="act" @click="loadLogs">Retry</button></div>
    <section v-else class="record">
      <p v-if="!logs.length" class="quiet">No activity logs found. Try adjusting your filters.</p>
      <template v-else>
        <p class="subtitle" style="padding-bottom:14px">Showing {{ logs.length }} of {{ totalLogs }} activity logs</p>
        <ul class="entries">
          <li v-for="log in logs" :key="log.id">
            <div class="record-head"><strong>{{ formatAction(log.action) }}</strong><time :datetime="log.created_at">{{ formatTimestamp(log.created_at) }}</time></div>
            <p v-if="log.entity_type" class="mono">{{ log.entity_type }} {{ log.entity_id }}</p>
            <details v-if="log.metadata && Object.keys(log.metadata).length"><summary>View Details</summary><pre>{{ JSON.stringify(log.metadata, null, 2) }}</pre></details>
          </li>
        </ul>
        <div v-if="totalPages > 1" class="pages"><button class="act-quiet" :disabled="currentPage === 1" @click="changePage(currentPage - 1)">Previous</button><span>Page {{ currentPage }} of {{ totalPages }}</span><button class="act-quiet" :disabled="currentPage === totalPages" @click="changePage(currentPage + 1)">Next</button></div>
      </template>
    </section>
  </div>
</template>

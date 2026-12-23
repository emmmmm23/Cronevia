<script setup lang="ts">
import UserAvatar from '@/components/shared/UserAvatar.vue'
import AppSheet from '@/components/shared/AppSheet.vue'
import { ref, reactive, onMounted } from 'vue'
import { getUsers, suspendUser, reactivateUser, type UserWithDetails } from '@/services/admin'

const loading = ref(true)
const error = ref('')
const users = ref<UserWithDetails[]>([])
const totalUsers = ref(0)
const currentPage = ref(1)
const totalPages = ref(1)

const filters = reactive({
  search: '',
  status: 'all' as 'all' | 'active' | 'suspended' | 'inactive',
  role: 'all' as 'all' | 'user' | 'super_admin',
})

const showConfirmModal = ref(false)
const confirmAction = ref<'suspend' | 'reactivate'>('suspend')
const selectedUser = ref<UserWithDetails | null>(null)
const actionLoading = ref(false)

const toast = reactive({
  show: false,
  message: '',
  type: 'success' as 'success' | 'error',
})

let searchTimeout: NodeJS.Timeout

async function loadUsers() {
  try {
    loading.value = true
    error.value = ''

    const result = await getUsers({
      search: filters.search,
      status: filters.status,
      role: filters.role,
      page: currentPage.value,
      perPage: 20,
    })

    if (result.error) {
      error.value = result.error
    } else {
      users.value = result.users
      totalUsers.value = result.total
      totalPages.value = result.totalPages || 1
    }
  } catch (err: any) {
    console.error('Load users error:', err)
    error.value = err.message || 'Failed to load users'
  } finally {
    loading.value = false
  }
}

function debouncedSearch() {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    currentPage.value = 1
    loadUsers()
  }, 500)
}

function changePage(page: number) {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    loadUsers()
  }
}

function handleSuspend(user: UserWithDetails) {
  selectedUser.value = user
  confirmAction.value = 'suspend'
  showConfirmModal.value = true
}

function handleReactivate(user: UserWithDetails) {
  selectedUser.value = user
  confirmAction.value = 'reactivate'
  showConfirmModal.value = true
}

async function confirmActionHandler() {
  if (!selectedUser.value) return

  try {
    actionLoading.value = true

    const result =
      confirmAction.value === 'suspend'
        ? await suspendUser(selectedUser.value.user_id)
        : await reactivateUser(selectedUser.value.user_id)

    if (result.success) {
      showToast(
        `User ${confirmAction.value === 'suspend' ? 'suspended' : 'reactivated'} successfully`,
        'success'
      )
      showConfirmModal.value = false
      await loadUsers()
    } else {
      showToast(result.error || 'Action failed', 'error')
    }
  } catch (err: any) {
    showToast(err.message || 'Action failed', 'error')
  } finally {
    actionLoading.value = false
  }
}

function showToast(message: string, type: 'success' | 'error') {
  toast.message = message
  toast.type = type
  toast.show = true
  setTimeout(() => {
    toast.show = false
  }, 3000)
}


function formatDate(dateString: string): string {
  const date = new Date(dateString)
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

onMounted(() => {
  loadUsers()
})
</script>

<template>
  <div>
    <header class="page-header"><div><h1>User Management</h1><p class="subtitle">Manage Cronevia users and their accounts</p></div></header>
    <div class="filters">
      <label class="wide">Find a user<input v-model="filters.search" type="search" placeholder="Search by name or username…" @input="debouncedSearch" /></label>
      <label>Status<select v-model="filters.status" @change="loadUsers"><option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="inactive">Inactive</option></select></label>
      <label>Role<select v-model="filters.role" @change="loadUsers"><option value="all">All roles</option><option value="user">User</option><option value="super_admin">Super Admin</option></select></label>
    </div>
    <p v-if="loading" class="quiet" role="status">Loading users…</p>
    <div v-else-if="error" class="problem" role="alert"><p>{{ error }}</p><button class="act" @click="loadUsers">Retry</button></div>
    <section v-else class="record">
      <p v-if="!users.length" class="quiet">No users found. Try adjusting your filters.</p>
      <template v-else>
        <div class="scroll">
          <table>
            <caption class="subtitle" style="text-align:left;padding-bottom:16px">Showing {{ users.length }} of {{ totalUsers }} users</caption>
            <thead><tr><th scope="col">User</th><th scope="col">Email</th><th scope="col">Status</th><th scope="col">Role</th><th scope="col">Joined</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              <tr v-for="user in users" :key="user.id">
                <td><div class="person"><UserAvatar :profile="user" :size="40"/><div><strong>{{ user.full_name }}</strong><small>@{{ user.username || 'no-username' }}</small></div></div></td>
                <td data-label="Email">{{ user.email || 'N/A' }}</td>
                <td data-label="Status"><span class="mark" :class="{active:'good',suspended:'bad'}[user.account_status as string]">{{ user.account_status }}</span></td>
                <td data-label="Role"><span v-if="user.role === 'super_admin'" class="mark ink">Super Admin</span><template v-else>User</template></td>
                <td data-label="Joined">{{ formatDate(user.created_at) }}</td>
                <td><div class="acts">
                  <RouterLink class="link" :to="`/admin/users/${user.user_id}`" :aria-label="`View ${user.full_name}`">View</RouterLink>
                  <button v-if="user.role !== 'super_admin' && user.account_status === 'active'" class="link" :aria-label="`Suspend ${user.full_name}`" @click="handleSuspend(user)">Suspend</button>
                  <button v-if="user.account_status === 'suspended'" class="link" :aria-label="`Reactivate ${user.full_name}`" @click="handleReactivate(user)">Reactivate</button>
                </div></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="totalPages > 1" class="pages"><button class="act-quiet" :disabled="currentPage === 1" @click="changePage(currentPage - 1)">Previous</button><span>Page {{ currentPage }} of {{ totalPages }}</span><button class="act-quiet" :disabled="currentPage === totalPages" @click="changePage(currentPage + 1)">Next</button></div>
      </template>
    </section>

    <AppSheet v-model="showConfirmModal" :title="confirmAction === 'suspend' ? 'Suspend User' : 'Reactivate User'">
      <p>Are you sure you want to {{ confirmAction }} <strong>{{ selectedUser?.full_name }}</strong>? {{ confirmAction === 'suspend' ? 'They will not be able to access their account.' : 'They will regain access to their account.' }}</p>
      <p v-if="toast.show && toast.type === 'error'" class="problem" role="alert" style="margin-top:16px">{{ toast.message }}</p>
      <div class="acts" style="margin-top:20px"><button class="act-quiet" @click="showConfirmModal = false">Cancel</button><button class="act" :disabled="actionLoading" @click="confirmActionHandler">{{ actionLoading ? 'Processing…' : 'Confirm' }}</button></div>
    </AppSheet>
    <p v-if="toast.show && !showConfirmModal" class="toast" :class="{bad:toast.type==='error'}" :role="toast.type==='error'?'alert':'status'">{{ toast.message }}</p>
  </div>
</template>

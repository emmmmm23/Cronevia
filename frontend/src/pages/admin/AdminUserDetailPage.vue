<script setup lang="ts">
import UserAvatar from '@/components/shared/UserAvatar.vue'
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getUserDetails, suspendUser, reactivateUser, type UserWithDetails } from '@/services/admin'

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const error = ref('')
const user = ref<UserWithDetails | null>(null)

async function loadUserDetails() {
  try {
    loading.value = true
    error.value = ''

    const userId = route.params.id as string
    const result = await getUserDetails(userId)

    if (result.error) {
      error.value = result.error
    } else {
      user.value = result.user
    }
  } catch (err: any) {
    console.error('Load user error:', err)
    error.value = err.message || 'Failed to load user details'
  } finally {
    loading.value = false
  }
}

async function handleSuspend() {
  if (!user.value || !confirm(`Suspend ${user.value.full_name}?`)) return

  const result = await suspendUser(user.value.user_id)
  if (result.success) {
    router.push('/admin/users')
  }
}

async function handleReactivate() {
  if (!user.value || !confirm(`Reactivate ${user.value.full_name}?`)) return

  const result = await reactivateUser(user.value.user_id)
  if (result.success) {
    await loadUserDetails()
  }
}


function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

onMounted(() => {
  loadUserDetails()
})
</script>

<template>
  <div>
    <RouterLink class="link" to="/admin/users">Back to Users</RouterLink>
    <p v-if="loading" class="quiet" role="status">Loading user details…</p>
    <div v-else-if="error" class="problem" role="alert"><p>{{ error }}</p><RouterLink to="/admin/users" class="act">Back to Users</RouterLink></div>
    <template v-else-if="user">
      <header class="page-header">
        <div class="person"><UserAvatar :profile="user" :size="80"/><div><h1>{{ user.full_name }}</h1><p class="subtitle">@{{ user.username || 'no-username' }}</p></div></div>
        <div class="acts"><span class="mark" :class="{active:'good',suspended:'bad'}[user.account_status as string]">{{ user.account_status }}</span><span class="mark" :class="{ink:user.role === 'super_admin'}">{{ user.role === 'super_admin' ? 'Super Admin' : 'User' }}</span></div>
      </header>
      <div class="columns">
        <section class="record"><h2>Contact Information</h2><dl class="lines"><div><dt>Email</dt><dd>{{ user.email || 'N/A' }}</dd></div><div><dt>Username</dt><dd>@{{ user.username || 'Not set' }}</dd></div></dl></section>
        <section class="record"><h2>Account Details</h2><dl class="lines"><div><dt>User ID</dt><dd class="mono">{{ user.user_id }}</dd></div><div><dt>Joined</dt><dd>{{ formatDate(user.created_at) }}</dd></div><div><dt>Last Updated</dt><dd>{{ formatDate(user.updated_at) }}</dd></div><div v-if="user.last_login"><dt>Last Login</dt><dd>{{ formatDate(user.last_login) }}</dd></div></dl></section>
        <section class="record"><h2>Statistics</h2><dl class="lines figures"><div><dt>Journal Entries</dt><dd>{{ user.total_journal_entries || 0 }}</dd></div><div><dt>Trips</dt><dd>{{ user.total_trips || 0 }}</dd></div></dl></section>
        <section class="record"><h2>Preferences</h2><dl class="lines"><div><dt>Timezone</dt><dd>{{ user.timezone || 'UTC' }}</dd></div><div><dt>Locale</dt><dd>{{ user.locale || 'en' }}</dd></div></dl></section>
      </div>
      <section v-if="user.bio" class="record"><h2>Bio</h2><p>{{ user.bio }}</p></section>
      <section v-if="user.role !== 'super_admin'" class="record"><h2>Account Actions</h2><div class="acts"><button v-if="user.account_status === 'active'" class="act" @click="handleSuspend">Suspend Account</button><button v-if="user.account_status === 'suspended'" class="act" @click="handleReactivate">Reactivate Account</button></div></section>
    </template>
  </div>
</template>

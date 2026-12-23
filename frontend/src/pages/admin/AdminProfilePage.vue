<script setup lang="ts">
import ProfilePortrait from '@/components/ProfilePortrait.vue'
import { ref, reactive, onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const saving = ref(false)

const form = reactive({
  full_name: '',
  username: '',
  bio: '',
  timezone: 'UTC',
  locale: 'en',
})

const toast = reactive({
  show: false,
  message: '',
  type: 'success' as 'success' | 'error',
})

async function saveProfile() {
  try {
    saving.value = true

    const result = await authStore.updateProfile(form)

    if (result.success) {
      showToast('Profile updated successfully', 'success')
    } else {
      showToast(result.error || 'Failed to update profile', 'error')
    }
  } catch (err: any) {
    showToast(err.message || 'Failed to update profile', 'error')
  } finally {
    saving.value = false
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

onMounted(() => {
  if (authStore.user?.profile) {
    form.full_name = authStore.user.profile.full_name || ''
    form.username = authStore.user.profile.username || ''
    form.bio = authStore.user.profile.bio || ''
    form.timezone = authStore.user.profile.timezone || 'UTC'
    form.locale = authStore.user.profile.locale || 'en'
  }
})
</script>

<template>
  <div>
    <header class="page-header"><div><h1>My Profile</h1><p class="subtitle">Manage your Super Admin profile</p></div><span class="mark ink">Super Admin</span></header>
    <section class="record">
      <h2>Profile Information</h2>
      <div class="portrait-row">
        <ProfilePortrait/>
        <form class="fields" @submit.prevent="saveProfile">
          <label>Full Name<input v-model="form.full_name" type="text" placeholder="Your full name" /></label>
          <label>Username<input v-model="form.username" type="text" placeholder="username" /></label>
          <label>Email<input :value="authStore.user?.email" type="email" disabled /><small>Email cannot be changed here.</small></label>
          <label>Bio<textarea v-model="form.bio" rows="4" placeholder="Tell us about yourself…" /></label>
          <button class="act" :disabled="saving">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
        </form>
      </div>
    </section>
    <section class="record">
      <h2>Preferences</h2>
      <form class="fields" @submit.prevent="saveProfile">
        <div class="pair"><label>Timezone<select v-model="form.timezone"><option value="UTC">UTC</option><option value="America/New_York">Eastern Time</option><option value="America/Chicago">Central Time</option><option value="America/Los_Angeles">Pacific Time</option><option value="Asia/Manila">Manila</option></select></label><label>Language<select v-model="form.locale"><option value="en">English</option><option value="es">Spanish</option><option value="fr">French</option></select></label></div>
        <button class="act" :disabled="saving">{{ saving ? 'Saving…' : 'Save Preferences' }}</button>
      </form>
    </section>
    <p v-if="toast.show" class="toast" :class="{bad:toast.type==='error'}" :role="toast.type==='error'?'alert':'status'">{{ toast.message }}</p>
  </div>
</template>

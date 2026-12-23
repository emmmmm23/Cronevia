<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import {
  getSystemSettings,
  updateSystemSettings,
  getFeatureSettings,
  toggleFeature as toggleFeatureService,
} from '@/services/admin'
import type { Database } from '@/types/database.types'

type SystemSettings = Database['public']['Tables']['system_settings']['Row']
type FeatureSetting = Database['public']['Tables']['feature_settings']['Row']

const activeTab = ref('general')
const loading = ref(true)
const loadingFeatures = ref(false)
const saving = ref(false)

const tabs = [
  { id: 'general', label: 'General' },
  { id: 'platform', label: 'Platform' },
  { id: 'features', label: 'Features' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'storage', label: 'Storage' },
]

const settings = reactive<Partial<SystemSettings>>({
  application_name: 'Cronevia',
  application_description: '',
  default_timezone: 'UTC',
  default_language: 'en',
  date_format: 'YYYY-MM-DD',
  time_format: '24h',
  registration_enabled: true,
  email_verification_required: false,
  maintenance_mode: false,
  maintenance_message: "We're currently improving your experience. Please check back soon.",
  default_theme: 'vintage',
  animations_enabled: true,
  vintage_effects_enabled: true,
  max_file_size_mb: 10,
  max_files_per_upload: 10,
})

const features = ref<FeatureSetting[]>([])

const toast = reactive({
  show: false,
  message: '',
  type: 'success' as 'success' | 'error',
})

async function loadSettings() {
  try {
    loading.value = true

    const { settings: systemSettings, error } = await getSystemSettings()
    if (error) {
      showToast(error, 'error')
    } else if (systemSettings) {
      Object.assign(settings, systemSettings)
    }
  } catch (err: any) {
    console.error('Load settings error:', err)
    showToast(err.message || 'Failed to load settings', 'error')
  } finally {
    loading.value = false
  }
}

async function loadFeatures() {
  try {
    loadingFeatures.value = true

    const { features: featureList, error } = await getFeatureSettings()
    if (error) {
      showToast(error, 'error')
    } else {
      features.value = featureList
    }
  } catch (err: any) {
    console.error('Load features error:', err)
  } finally {
    loadingFeatures.value = false
  }
}

async function saveSettings() {
  try {
    saving.value = true

    const { success, error } = await updateSystemSettings(settings)
    if (success) {
      showToast('Settings saved successfully', 'success')
    } else {
      showToast(error || 'Failed to save settings', 'error')
    }
  } catch (err: any) {
    console.error('Save settings error:', err)
    showToast(err.message || 'Failed to save settings', 'error')
  } finally {
    saving.value = false
  }
}

async function toggleFeature(feature: FeatureSetting) {
  try {
    const { success, error } = await toggleFeatureService(
      feature.feature_key,
      feature.enabled ?? false
    )
    if (success) {
      showToast(`${feature.feature_name} ${feature.enabled ? 'enabled' : 'disabled'}`, 'success')
    } else {
      // Revert on error
      feature.enabled = !feature.enabled
      showToast(error || 'Failed to update feature', 'error')
    }
  } catch (err: any) {
    feature.enabled = !feature.enabled
    showToast(err.message || 'Failed to update feature', 'error')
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
  loadSettings()
  loadFeatures()
})
</script>

<template>
  <div>
    <header class="page-header"><div><h1>Settings</h1><p class="subtitle">Manage platform configuration and features</p></div></header>
    <div class="tabs" role="group" aria-label="Settings sections"><button v-for="tab in tabs" :key="tab.id" :aria-pressed="activeTab === tab.id" @click="activeTab = tab.id">{{ tab.label }}</button></div>
    <section class="record filed">
      <p v-if="loading" class="quiet" role="status">Loading settings…</p>
      <template v-else>
        <div v-show="activeTab === 'general'" class="fields">
          <div><h2>General Settings</h2><p>Basic platform configuration</p></div>
          <label>Application Name<input v-model="settings.application_name" type="text" placeholder="Cronevia" /></label>
          <label>Application Description<textarea v-model="settings.application_description" rows="3" placeholder="Plan → Live → Remember" /></label>
          <div class="pair"><label>Default Timezone<select v-model="settings.default_timezone"><option value="UTC">UTC</option><option value="America/New_York">Eastern Time</option><option value="America/Chicago">Central Time</option><option value="America/Denver">Mountain Time</option><option value="America/Los_Angeles">Pacific Time</option><option value="Asia/Manila">Manila</option><option value="Europe/London">London</option></select></label><label>Default Language<select v-model="settings.default_language"><option value="en">English</option><option value="es">Spanish</option><option value="fr">French</option><option value="de">German</option><option value="ja">Japanese</option></select></label><label>Date Format<select v-model="settings.date_format"><option value="YYYY-MM-DD">2026-09-12</option><option value="MM/DD/YYYY">09/12/2026</option><option value="DD/MM/YYYY">12/09/2026</option><option value="MMMM D, YYYY">September 12, 2026</option></select></label><label>Time Format<select v-model="settings.time_format"><option value="12h">12-hour</option><option value="24h">24-hour</option></select></label></div>
          <button class="act" :disabled="saving" @click="saveSettings">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
        </div>

        <div v-show="activeTab === 'platform'" class="fields">
          <div><h2>Platform Settings</h2><p>Control platform access and behavior. Changes here save straight away.</p></div>
          <div>
            <label class="switch"><input v-model="settings.registration_enabled" type="checkbox" @change="saveSettings" /><span><strong>User Registration</strong><small>Allow new users to create accounts</small></span></label>
            <label class="switch"><input v-model="settings.email_verification_required" type="checkbox" @change="saveSettings" /><span><strong>Email Verification</strong><small>Require email verification for new accounts</small></span></label>
            <label class="switch"><input v-model="settings.maintenance_mode" type="checkbox" @change="saveSettings" /><span><strong>Maintenance Mode</strong><small>Restrict access to the platform (Super Admin can still access)</small></span></label>
          </div>
          <template v-if="settings.maintenance_mode"><label>Maintenance Message<textarea v-model="settings.maintenance_message" rows="3" placeholder="We're currently improving your experience..." /></label><button class="act" :disabled="saving" @click="saveSettings">Update Message</button></template>
        </div>

        <div v-show="activeTab === 'features'" class="fields">
          <div><h2>Feature Management</h2><p>Enable or disable Cronevia features. Changes here save straight away.</p></div>
          <p v-if="loadingFeatures" class="quiet" role="status">Loading features…</p>
          <div v-else>
            <label v-for="feature in features" :key="feature.feature_key" class="switch"><input v-model="feature.enabled" type="checkbox" @change="toggleFeature(feature)" /><span><strong>{{ feature.feature_name }}</strong><small>{{ feature.feature_description }}</small></span></label>
            <p v-if="!features.length" class="quiet">No features to manage.</p>
          </div>
        </div>

        <div v-show="activeTab === 'appearance'" class="fields">
          <div><h2>Appearance</h2><p>Platform theme and visual settings</p></div>
          <label>Default Theme<select v-model="settings.default_theme"><option value="vintage">Vintage (Default)</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
          <div>
            <label class="switch"><input v-model="settings.animations_enabled" type="checkbox" /><span><strong>Animations Enabled</strong><small>Enable smooth transitions and animations</small></span></label>
            <label class="switch"><input v-model="settings.vintage_effects_enabled" type="checkbox" /><span><strong>Vintage Effects</strong><small>Enable vintage paper texture and film grain effects</small></span></label>
          </div>
          <button class="act" :disabled="saving" @click="saveSettings">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
        </div>

        <div v-show="activeTab === 'storage'" class="fields">
          <div><h2>Storage Settings</h2><p>File upload and storage limits</p></div>
          <label>Max File Size (MB)<input v-model.number="settings.max_file_size_mb" type="number" min="1" max="100" /><small>Maximum size for individual file uploads</small></label>
          <label>Max Files Per Upload<input v-model.number="settings.max_files_per_upload" type="number" min="1" max="50" /><small>Maximum number of files that can be uploaded at once</small></label>
          <button class="act" :disabled="saving" @click="saveSettings">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
        </div>
      </template>
    </section>
    <p v-if="toast.show" class="toast" :class="{bad:toast.type==='error'}" :role="toast.type==='error'?'alert':'status'">{{ toast.message }}</p>
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
</script>

<template>
  <div>
    <header class="page-header"><div><h1>Security</h1><p class="subtitle">Manage your account security settings</p></div></header>
    <section class="record">
      <h2>Password and two-factor</h2>
      <p style="margin-bottom:16px">Change your password, set up an authenticator, or sign out other devices from your account settings.</p>
      <RouterLink class="act" to="/settings">Open account settings</RouterLink>
    </section>
    <div class="columns">
      <section class="record"><h2>Security Recommendations</h2>
        <ul class="entries">
          <li><strong>Use a strong password</strong><p>Include uppercase, lowercase, numbers, and special characters</p></li>
          <li><strong>Keep your account secure</strong><p>Never share your Super Admin credentials with anyone</p></li>
          <li><strong>Monitor activity logs</strong><p>Regularly review admin activity logs for suspicious behavior</p></li>
        </ul>
      </section>
      <section class="record"><h2>Account Information</h2><dl class="lines"><div><dt>Email</dt><dd>{{ authStore.user?.email }}</dd></div><div><dt>Role</dt><dd>Super Admin</dd></div><div><dt>Account Status</dt><dd class="mark good">Active</dd></div></dl></section>
    </div>
  </div>
</template>

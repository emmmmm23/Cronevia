<template>
  <BookShell>
    <header>
      <h1>Forgot Password</h1>
      <p v-if="!emailSent">Enter your email address and we’ll send you a link to reset your password.</p>
    </header>

    <form v-if="!emailSent" @submit.prevent="handleSubmit">
      <div class="auth-field">
        <label for="email">Email Address</label>
        <input
          id="email" v-model="email" name="email" type="email" required autocomplete="email"
          autocapitalize="none" spellcheck="false" placeholder="you@example.com" :disabled="loading"
        />
      </div>
      <p v-if="errorMessage" role="alert">{{ errorMessage }}</p>
      <button class="book-submit" :disabled="loading">{{ loading ? 'Sending…' : 'Send Reset Link' }}</button>
      <p class="book-switch">Remembered it? <RouterLink to="/login">Back to login</RouterLink></p>
    </form>

    <div v-else class="book-stack">
      <p role="status">If an account exists with that email, you’ll receive a password reset link shortly.</p>
      <RouterLink class="book-submit" to="/login">Return to Login</RouterLink>
    </div>
  </BookShell>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import BookShell from '@/components/auth/BookShell.vue'

const auth = useAuthStore()

// Form state
const email = ref('')
const loading = ref(false)
const errorMessage = ref('')
const emailSent = ref(false)

async function handleSubmit() {
  if (!email.value) {
    errorMessage.value = 'Please enter your email address.'
    return
  }

  try {
    loading.value = true
    errorMessage.value = ''

    const result = await auth.requestPasswordReset(email.value)

    if (result.success) {
      emailSent.value = true
    } else {
      errorMessage.value = result.error || 'Failed to send reset email. Please try again.'
    }
  } catch (error: any) {
    console.error('Password reset error:', error)
    errorMessage.value = 'The request could not be completed. Please try again.'
  } finally {
    loading.value = false
  }
}
</script>

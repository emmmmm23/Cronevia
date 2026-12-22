<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { safeReturnPath } from '@/services/account-security'
import { useAuthStore } from '@/stores/auth'
import PasswordField from './PasswordField.vue'
import JournalScene from './JournalScene.vue'
import './account-book.css'

const props = defineProps<{signup?:boolean}>()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const destination = computed(() => safeReturnPath(route.query.redirect, '/home'))
const alternate = computed(() => ({
  name: props.signup ? 'login' : 'register',
  query: route.query.redirect ? {redirect: destination.value} : {}
}))
const notice = computed(() => ({
  email_confirmed: 'Your email is confirmed. Sign in to continue.',
  password_reset: 'Your email is confirmed, but your password was not saved. Use “Forgot your password?” to set a new one.',
  email_link: 'Email links don’t sign you in. Enter your details below. If your email isn’t confirmed yet, you can request a code.'
}[String(route.query.notice)]))
const fullName = ref('')
const email = ref('')
const password = ref('')
const confirm = ref('')
const code = ref('')
const pendingEmail = ref('')
const error = ref('')
const message = ref('')
const busy = ref(false)
const seconds = ref(0)
const emailField = ref<HTMLInputElement>()
const codeField = ref<HTMLInputElement>()
let timer: number | undefined
// Held in memory until the code is verified, then saved over any earlier unconfirmed signup.
let signupPassword = ''
let active = true
onUnmounted(() => { active = false; signupPassword = ''; window.clearInterval(timer) })

function cooldown() {
  window.clearInterval(timer)
  const until = Date.now() + 60000
  seconds.value = 60
  timer = window.setInterval(() => {
    seconds.value = Math.max(0, Math.ceil((until - Date.now()) / 1000))
    if (!seconds.value) window.clearInterval(timer)
  }, 1000)
}

function changeEmail() {
  if (busy.value) return
  signupPassword = ''
  pendingEmail.value = code.value = message.value = error.value = ''
  nextTick(() => emailField.value?.focus())
}

async function submit() {
  if (busy.value) return
  error.value = message.value = ''
  if (!pendingEmail.value && props.signup) {
    if (!fullName.value.trim()) { error.value = 'Enter your name.'; return }
    if (password.value !== confirm.value) { error.value = 'Passwords do not match.'; return }
  }
  busy.value = true
  const address = email.value.trim()
  const verifying = !!pendingEmail.value
  try {
    const result = verifying
      ? await auth.verifySignup(pendingEmail.value, code.value, signupPassword)
      : props.signup
        ? await auth.register(fullName.value.trim(), address, password.value, destination.value)
        : await auth.login(address, password.value)
    if (!active) return
    if (!verifying && ((props.signup && result.success) || ('needsConfirmation' in result && result.needsConfirmation))) {
      signupPassword = props.signup ? password.value : ''
      password.value = confirm.value = ''
      pendingEmail.value = address
      if (props.signup) cooldown()
      nextTick(() => codeField.value?.focus())
    } else if (result.success) {
      code.value = password.value = confirm.value = signupPassword = ''
      await router.replace(destination.value)
    } else if ('notice' in result && result.notice) {
      pendingEmail.value = code.value = signupPassword = ''
      await router.replace({name:'login',query:{redirect:destination.value,notice:result.notice}})
    } else {
      error.value = result.error || 'Please check your details and try again.'
      if (verifying) codeField.value?.select()
    }
  } catch {
    error.value = 'We could not connect. Please try again.'
  } finally { busy.value = false }
}

async function resend() {
  if (busy.value || seconds.value || !pendingEmail.value) return
  busy.value = true
  error.value = message.value = ''
  try {
    const result = await auth.resendSignup(pendingEmail.value, destination.value)
    if (!active) return
    if (result.success) {
      code.value = ''
      cooldown()
      message.value = 'Check your inbox for the latest code.'
      codeField.value?.focus()
    } else error.value = result.error || 'Please try again later.'
  } finally { busy.value = false }
}
</script>

<template>
  <main class="account-desk">
    <div class="account-book">
      <div class="book-cover">
        <RouterLink class="book-title" to="/" aria-label="Cronevia home">Cronevia<span>.</span></RouterLink>
        <JournalScene class="journal-scene" />
        <p>Write today. Travel back anytime.</p>
      </div>
      <section class="book-leaf">
        <div class="account-form">
          <header>
            <div v-if="signup || pendingEmail" class="book-step">
              <span>{{ pendingEmail ? '02' : '01' }} / 02</span>
              {{ pendingEmail ? 'Email verification' : 'Your details' }}
            </div>
            <h1>{{ pendingEmail ? 'Check your inbox' : signup ? 'Create Account' : 'Welcome Back' }}</h1>
            <p v-if="pendingEmail">Enter the code from the confirmation email for <strong>{{ pendingEmail }}</strong>.</p>
            <p v-else-if="signup">We’ll email you a code to confirm your address.</p>
            <p v-else>Sign in to pick up where you left off.</p>
          </header>

          <p v-if="!pendingEmail && route.query.notice==='local_sign_out_only'" class="book-note">You are signed out on this device. Other devices could not be signed out. Please retry once connected.</p>
          <p v-if="!pendingEmail && notice" class="book-note" role="status">{{ notice }}</p>
          <p v-if="['account_suspended','account_unavailable'].includes(String(route.query.error))" class="book-note">This account is unavailable. Please contact support.</p>

          <form v-if="pendingEmail" key="code" @submit.prevent="submit">
            <div class="auth-field">
              <label for="signup-code">Verification code</label>
              <input id="signup-code" ref="codeField" v-model="code" inputmode="numeric" autocomplete="one-time-code"
                pattern="[0-9]{6,10}" maxlength="10" required spellcheck="false" :readonly="busy" />
            </div>
            <p v-if="error" role="alert">{{ error }}</p>
            <p v-if="message" role="status">{{ message }}</p>
            <button class="book-submit" :disabled="busy">Verify email</button>
            <div class="book-links">
              <button type="button" :disabled="busy || !!seconds" @click="resend">Resend code{{ seconds ? ' ('+seconds+'s)' : '' }}</button>
              <button type="button" :disabled="busy" @click="changeEmail">Change email</button>
            </div>
            <p class="book-note">Check spam if you don’t see it. If you already have an account, no code is sent: sign in or reset your password instead. Only enter your code here and never share it.</p>
          </form>

          <form v-else key="details" @submit.prevent="submit">
            <fieldset :disabled="busy">
              <div v-if="signup" class="auth-field">
                <label for="name">Full Name</label>
                <input id="name" v-model="fullName" name="name" autocomplete="name" maxlength="100" required />
              </div>
              <div class="auth-field">
                <label for="email">Email Address</label>
                <input id="email" ref="emailField" v-model="email" name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="you@example.com" required />
              </div>
              <PasswordField id="password" v-model="password" label="Password" :autocomplete="signup?'new-password':'current-password'" :minlength="signup?12:undefined" :describedby="signup?'password-help':undefined" />
              <p v-if="signup" id="password-help">Use at least 12 characters.</p>
              <PasswordField v-if="signup" id="password-confirm" v-model="confirm" label="Confirm Password" autocomplete="new-password" />
              <RouterLink v-else class="book-forgot" to="/forgot-password">Forgot your password?</RouterLink>
            </fieldset>
            <p v-if="error" role="alert">{{ error }}</p>
            <button class="book-submit" :disabled="busy">
              {{ busy ? 'Please wait…' : signup ? 'Create Account' : 'Sign In' }}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>
            </button>
          </form>

          <p class="book-switch">
            {{ signup ? 'Already have an account?' : 'New to Cronevia?' }}
            <RouterLink :to="alternate">{{ signup ? 'Sign in' : 'Create an account' }}</RouterLink>
          </p>
          <p v-if="!signup && !pendingEmail" class="book-note">For privacy, you’ll need to sign in again if you refresh or open a new tab.</p>
        </div>
      </section>
    </div>
  </main>
</template>

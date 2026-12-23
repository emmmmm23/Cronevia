<script setup lang="ts">
import {computed,ref} from 'vue'
import {useRouter} from 'vue-router'
import BookShell from '@/components/auth/BookShell.vue'
import PasswordField from '@/components/auth/PasswordField.vue'
import {useAuthStore} from '@/stores/auth'
import {recoveryState,openPasswordRecovery} from '@/services/password-recovery'
const auth=useAuthStore(),router=useRouter()
const password=ref(''),confirmation=ref(''),code=ref(''),factorId=ref(recoveryState.factors[0]?.id||''),busy=ref(false),error=ref(''),complete=ref(false)
const ready=computed(()=>auth.recoverySession&&recoveryState.status==='ready')
async function submit(){
 error.value=''
 if(password.value.length<12||password.value.length>128){error.value='Use a password between 12 and 128 characters.';return}
 if(password.value!==confirmation.value){error.value='Passwords do not match.';return}
 busy.value=true
 try{const result=await auth.changePassword(password.value,factorId.value||recoveryState.factors[0]?.id||'',code.value);if(result.success){complete.value=true;password.value='';confirmation.value='';code.value=''}else error.value=result.error||'Your password could not be updated.'}finally{busy.value=false}
}
async function leave(path:string){await auth.cancelRecovery();await router.replace(path)}
</script>
<template>
 <BookShell>
  <header>
   <h1>{{complete?'Password updated':'Reset Password'}}</h1>
   <p v-if="ready&&!complete">Choose a new password for the account linked to this email. You’ll sign in after saving it.</p>
  </header>
  <div v-if="complete" class="book-stack">
   <p role="status">Your password has been reset successfully! Sign in with your new password to open your account.</p>
   <button class="book-submit" @click="leave('/login')">Sign In</button>
  </div>
  <p v-else-if="recoveryState.status==='checking'" role="status">Checking your reset link…</p>
  <template v-else-if="ready">
   <form @submit.prevent="submit">
    <fieldset :disabled="busy">
     <PasswordField id="new-password" v-model="password" label="New Password" autocomplete="new-password" :minlength="12" :maxlength="128" describedby="password-help"/>
     <p id="password-help">Use 12–128 characters.</p>
     <PasswordField id="confirm-password" v-model="confirmation" label="Confirm New Password" autocomplete="new-password" :minlength="12" :maxlength="128"/>
     <template v-if="recoveryState.requiresMfa">
      <div v-if="recoveryState.factors.length>1" class="auth-field"><label for="recovery-factor">Authenticator</label><select id="recovery-factor" v-model="factorId"><option v-for="factor in recoveryState.factors" :key="factor.id" :value="factor.id">{{factor.name}}</option></select></div>
      <div class="auth-field"><label for="recovery-code">Authenticator code</label><input id="recovery-code" v-model="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required aria-describedby="recovery-code-help"/></div>
      <p id="recovery-code-help" class="book-help">Your existing two-factor protection still applies.</p>
     </template>
    </fieldset>
    <p v-if="error" role="alert">{{error}}</p>
    <button class="book-submit" :disabled="busy">{{busy?'Saving password…':'Reset Password'}}</button>
   </form>
   <p class="book-note">Password recovery only. Your journal stays closed.</p>
   <div class="book-links"><button type="button" :disabled="busy" @click="leave('/login')">Cancel and return to sign in</button></div>
  </template>
  <div v-else class="book-stack">
   <p role="alert">{{recoveryState.error||'Open a fresh password reset link from your email to continue. This page cannot reset a password using a normal account login.'}}</p>
   <button v-if="recoveryState.canRetry" class="book-submit" @click="openPasswordRecovery()">Try again</button>
   <button v-else class="book-submit" @click="leave('/forgot-password')">Request a new reset link</button>
   <div class="book-links">
    <button v-if="recoveryState.canRetry" type="button" @click="leave('/forgot-password')">Request a new reset link</button>
    <button type="button" @click="leave('/login')">Back to sign in</button>
   </div>
  </div>
 </BookShell>
</template>

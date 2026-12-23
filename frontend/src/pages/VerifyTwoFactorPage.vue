<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BookShell from '@/components/auth/BookShell.vue'
import { useAuthStore } from '@/stores/auth'
import { accountError, safeReturnPath, verifiedFactors, verifyFactor } from '@/services/account-security'
const auth=useAuthStore(),route=useRoute(),router=useRouter()
const factors=ref<Awaited<ReturnType<typeof verifiedFactors>>>([]),factor=ref(''),code=ref(''),busy=ref(false),error=ref('')
async function load(){
 busy.value=true;error.value=''
 try{
  await auth.refreshSecurity()
  if(auth.securityChecked&&!auth.mfaRequired){await router.replace(safeReturnPath(route.query.redirect,'/home'));return}
  factors.value=await verifiedFactors();factor.value=factors.value[0]?.id||''
  if(!factors.value.length)error.value='Security verification could not finish. Retry, or sign out and sign in again.'
 }catch(e){error.value=accountError(e,'Your authenticator settings could not load. Please retry.')}
 finally{busy.value=false}
}
async function verify(){
 if(busy.value)return
 busy.value=true;error.value=''
 try{
  await verifyFactor(factor.value,code.value);code.value='';await auth.refreshSecurity()
  if(!auth.securityChecked||auth.mfaRequired)throw new Error('Security check incomplete')
  await router.replace(safeReturnPath(route.query.redirect,'/home'))
 }catch(e){code.value='';error.value=accountError(e,'That code could not be verified. Use the latest code from your authenticator app.')}
 finally{busy.value=false}
}
async function signOut(){await auth.logout();await router.replace('/login')}
onMounted(load)
</script>
<template>
 <BookShell>
  <header>
   <h1>One more step to your space.</h1>
   <p>Enter the six-digit code from your authenticator app to finish signing in.</p>
  </header>
  <form v-if="factors.length" @submit.prevent="verify">
   <div v-if="factors.length>1" class="auth-field"><label for="factor">Authenticator</label><select id="factor" v-model="factor" :disabled="busy"><option v-for="item in factors" :key="item.id" :value="item.id">{{item.friendly_name||'Authenticator app'}}</option></select></div>
   <div class="auth-field"><label for="factor-code">Authenticator code</label><input id="factor-code" v-model="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required autofocus :disabled="busy" /></div>
   <p v-if="error" role="alert">{{error}}</p>
   <button class="book-submit" :disabled="busy">{{busy?'Verifying…':'Verify and continue'}}</button>
  </form>
  <div v-else class="book-stack">
   <p v-if="error" role="alert">{{error}}</p>
   <button class="book-submit" :disabled="busy" @click="load">{{busy?'Checking…':'Retry verification'}}</button>
  </div>
  <p class="book-note">If you have lost your phone, use a backup authenticator from the list. Account recovery requires the site owner; your second factor cannot be skipped here.</p>
  <div class="book-links"><button type="button" :disabled="busy" @click="signOut">Sign out</button></div>
 </BookShell>
</template>

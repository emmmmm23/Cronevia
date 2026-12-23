<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/stores/auth'
import ProfilePortrait from '@/components/ProfilePortrait.vue'
import TwoFactorSettings from '@/components/TwoFactorSettings.vue'
import { accountError, changeAccountPassword, verifiedFactors } from '@/services/account-security'
import { appearance, applyTheme, type Theme } from '@/services/theme'
const props=defineProps<{ profile?: boolean }>()
const auth=useAuthStore()
const name=ref(auth.profile?.full_name||''),bio=ref(auth.profile?.bio||''),timezone=ref(auth.profile?.timezone||'UTC')
const theme=ref<Theme>(appearance.value),notifications=ref(true),password=ref(''),confirm=ref(''),current=ref(''),code=ref(''),nonce=ref(''),nonceSent=ref(false)
const preferencesReady=ref(!!props.profile)
const message=ref(''),error=ref(''),saving=ref(false),factor=ref(''),factors=ref<Awaited<ReturnType<typeof verifiedFactors>>>([])
// Messages sit above the forms, so bring them into view for the longer ones.
const notice=ref<HTMLElement>()
watch([error,message],async([e,m])=>{if(!e&&!m)return;await nextTick();if(e)notice.value?.focus({preventScroll:true});notice.value?.scrollIntoView({block:'nearest'})})
async function loadPasswordFactors(){try{factors.value=await verifiedFactors();factor.value=factors.value[0]?.id||''}catch{error.value='Security settings could not load. Please refresh before changing your password.'}}
onMounted(async()=>{
 if(props.profile||!auth.user)return
 await loadPasswordFactors()
 const result=await supabase.from('user_settings').select('*').eq('user_id',auth.user.id).maybeSingle()
 if(result.error){error.value='Your preferences could not load. Please refresh and try again.';return}
 if(result.data){theme.value=result.data.theme||'vintage';applyTheme(theme.value);notifications.value=result.data.email_notifications??true;timezone.value=result.data.timezone||'UTC'}
 preferencesReady.value=true
})
async function save(){
 error.value='';message.value=''
 try{new Intl.DateTimeFormat('en',{timeZone:timezone.value}).format()}catch{error.value='Choose a valid time zone, such as Asia/Manila.';return}
 saving.value=true
 try{
  if(props.profile){const r=await auth.updateProfile({full_name:name.value.trim(),bio:bio.value,timezone:timezone.value});if(!r.success)throw new Error('Profile unavailable')}
  else{
   if(!auth.user)throw new Error('Sign in required')
   const r=await supabase.from('user_settings').upsert({user_id:auth.user.id,theme:theme.value,email_notifications:notifications.value,timezone:timezone.value},{onConflict:'user_id'}).select().single()
   if(r.error)throw r.error
   applyTheme(theme.value)
  }
  message.value='Saved.'
 }catch{error.value='Your changes could not be saved. Please try again.'}finally{saving.value=false}
}
async function requestNonce(){
 if(saving.value)return
 saving.value=true;error.value=''
 try{const r=await supabase.auth.reauthenticate();if(r.error)throw r.error;nonceSent.value=true;message.value='Check your email for a verification code.'}
 catch(e){error.value=accountError(e,'A verification email could not be sent. Please try again.')}
 finally{saving.value=false}
}
async function changePassword(){
 error.value='';message.value=''
 if(password.value!==confirm.value){error.value='Passwords do not match.';return}
 if(password.value.length<12||password.value.length>128){error.value='Use a password between 12 and 128 characters.';return}
 saving.value=true
 try{
  const result=await changeAccountPassword(password.value,current.value,factor.value,code.value,nonce.value)
  password.value='';confirm.value='';current.value='';code.value='';nonce.value='';nonceSent.value=false
  message.value=result.otherSessionsRevoked?'Password updated. Other devices will need to sign in again when their access expires.':'Password updated. Use Sign out everywhere below to retry ending other sessions.'
 }catch(e){code.value='';error.value=accountError(e,'Password could not be updated. Check your current password and authenticator code. If an email code is required, request one below.')}
 finally{saving.value=false}
}
const signingOut = ref(false)
async function signOutEverywhere() {
  if (saving.value || signingOut.value) return
  signingOut.value = true
  const revoked = await auth.logout().catch(() => false)
  window.location.replace(revoked ? '/login' : '/login?notice=local_sign_out_only')
}
</script>
<template><div class="account-page">
  <header class="account-head"><h1>{{profile?'Your profile':'Settings'}}</h1><p>{{profile?'A familiar face and a few words to accompany your stories.':'Settle in. Choose how Cronevia feels and how it keeps in touch.'}}</p></header>
  <div ref="notice" class="notice" tabindex="-1"><p v-if="error" role="alert" class="account-alert">{{error}}</p><p v-if="message" role="status" class="account-success">{{message}}</p></div>

  <!-- The ownership page at the front of the journal. -->
  <div v-if="profile" class="flyleaf">
    <div class="flyleaf-photo"><ProfilePortrait/></div>
    <form class="flyleaf-lines" @submit.prevent="save">
      <h2>This journal belongs to</h2>
      <label class="owner">Display name<input v-model="name" required maxlength="100" autocomplete="name" placeholder="What should we call you?" /></label>
      <label>A little about you<textarea v-model="bio" maxlength="500" rows="4" placeholder="The places, people, and small things you love…" /></label>
      <label>Time zone<input v-model="timezone" required placeholder="Asia/Manila" aria-describedby="zone-help" /></label>
      <p id="zone-help">Used to show dates and moments in your local time.</p>
      <p class="owner-mail">Signed in as <span>{{auth.user?.email}}</span></p>
      <button :disabled="saving||!preferencesReady" class="account-primary">{{saving?'Saving your changes…':'Save profile'}}</button>
    </form>
  </div>

  <div v-else class="ledger">
    <form @submit.prevent="save" class="account-card">
      <div class="card-heading"><h2>Preferences</h2><p>A few thoughtful defaults for your account.</p></div>
      <div class="card-body">
        <p class="settings-email">Account email <strong>{{auth.user?.email||'Not signed in'}}</strong></p>
        <label class="field">Page appearance<select v-model="theme" :disabled="!preferencesReady||saving" @change="applyTheme(theme)"><option value="vintage">Vintage · brown ink &amp; aged paper</option><option value="light">Light · soft and bright</option><option value="dark">Dark · easy on the eyes</option></select></label>
        <label class="field">Time zone<input v-model="timezone" required placeholder="Asia/Manila" /><small>Used to show dates and moments in your local time.</small></label>
        <label class="toggle-row"><input v-model="notifications" :disabled="!preferencesReady||saving" type="checkbox" /><span><strong>Notes from Cronevia</strong><small>Receive account and memory reminders by email.</small></span></label>
        <button :disabled="saving||!preferencesReady" class="account-primary">{{saving?'Saving your changes…':'Save preferences'}}</button>
      </div>
    </form>
    <form @submit.prevent="changePassword" class="account-card">
      <div class="card-heading"><h2>Account security</h2><p>Choose a password only you know.</p></div>
      <div class="card-body">
        <label class="field">Current password<input v-model="current" type="password" autocomplete="current-password" required maxlength="128" /></label>
        <label class="field">New password<input v-model="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required placeholder="At least 12 characters" /></label>
        <label class="field">Confirm new password<input v-model="confirm" type="password" autocomplete="new-password" required placeholder="Enter it once more" /></label>
        <label v-if="factors.length>1" class="field">Authenticator<select v-model="factor"><option v-for="f in factors" :key="f.id" :value="f.id">{{f.friendly_name||'Authenticator app'}}</option></select></label>
        <label v-if="factors.length" class="field">Current authenticator code<input v-model="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required /></label>
        <label v-if="nonceSent" class="field">Email verification code<input v-model="nonce" autocomplete="one-time-code" maxlength="10" required /></label>
        <div class="card-actions"><button :disabled="saving" class="account-primary">{{saving?'Updating…':'Update password'}}</button><button type="button" class="account-secondary" :disabled="saving" @click="requestNonce">Request email verification code</button></div>
      </div>
    </form>
    <TwoFactorSettings class="account-card" @changed="loadPasswordFactors" />
    <section class="account-card" aria-labelledby="sessions-heading">
      <div class="card-heading"><h2 id="sessions-heading">Signed-in devices</h2><p>Lost a device, or signed in somewhere shared?</p></div>
      <div class="card-body">
        <p id="sessions-help">If you shared a session token or lost a device, sign out everywhere, including here. Other devices may keep access until their current access tokens expire.</p>
        <button type="button" class="account-secondary" :disabled="saving || signingOut"
          aria-describedby="sessions-help" @click="signOutEverywhere">
          {{ signingOut ? 'Signing out…' : 'Sign out everywhere' }}
        </button>
      </div>
    </section>
  </div>
</div></template>
<style scoped>
.account-page{max-width:1000px;margin:0 auto;padding:42px 32px 80px;color:#392d28}
.account-head{margin-bottom:28px}
.account-head h1{margin:0 0 6px;font:400 clamp(38px,5vw,54px)/1.05 'IM Fell English',Georgia,serif;color:#1f2a44}
.account-head p{margin:0;font:italic 20px/1.45 'Crimson Text',Georgia,serif;color:#493020}
.notice{outline:0;scroll-margin:20px}
.account-alert,.account-success{margin:0 0 18px;padding:12px 14px;border:1px solid;font:17px/1.4 'Crimson Text',Georgia,serif}
.account-alert{background:#f9e7e3;color:#842e25}.account-success{background:#e8eee2;color:#3d5539}

/* Settings: one ruled sheet, headings kept in the margin left of the red rule. */
.ledger{--margin:270px;background:#fcfaf5;border:1px solid #d7c7b3;box-shadow:0 14px 26px -22px #2b1f1799}
.account-card{display:grid;grid-template-columns:var(--margin) minmax(0,1fr);background-color:#fcfaf5}
.account-card+.account-card{border-top:1px solid #d7c7b3}
.account-card :deep(.card-heading){padding:28px 26px 28px 30px;border-right:1px solid #b8475566}
.account-card :deep(.card-heading h2){margin:0 0 6px;font:400 24px/1.2 'IM Fell English',Georgia,serif;color:#74283c}
.account-card :deep(.card-heading p){margin:0;font:17px/1.45 'Crimson Text',Georgia,serif;color:#6b5a48}
.account-card :deep(.card-body){display:grid;gap:20px;min-width:0;padding:28px 34px 34px;font:15px/1.6 Inter,system-ui,sans-serif}
.account-card :deep(.card-body p){margin:0}
.account-card :deep(label:not(.toggle-row)){display:grid;gap:7px;max-width:460px;font-size:14px;font-weight:600;color:#5c4d41}
.account-card :deep(small){font-size:13px;font-weight:400;color:#6b5a48}
.account-card :deep(:is(input:not([type=checkbox]),select)){width:100%;min-height:46px;padding:10px 12px;border:1px solid #a08b6b;border-radius:3px;background:#fffefa;color:#392d28;font:16px Inter,system-ui,sans-serif}
.account-card :deep(::placeholder){color:#74675a;opacity:1}
.settings-email strong{display:block;font-weight:600;overflow-wrap:anywhere}
.toggle-row{display:flex;gap:14px;align-items:flex-start;min-height:44px;cursor:pointer}
.toggle-row span{display:grid;gap:2px}
.toggle-row input{width:22px;height:22px;margin-top:2px;flex:none;accent-color:#74283c}
.card-actions{display:flex;flex-wrap:wrap;gap:12px}
.account-page :deep(:is(.account-primary,.account-secondary)){justify-self:start;min-height:46px;padding:9px 20px;border:1px solid #74283c;border-radius:3px;font:600 17px/1.3 'Crimson Text',Georgia,serif;cursor:pointer}
.account-page :deep(.account-primary){background:#74283c;color:#fffaf2}
.account-page :deep(.account-primary:hover:not(:disabled)){background:#5a0019}
.account-page :deep(.account-secondary){background:transparent;color:#74283c}
.account-page :deep(.account-secondary:hover:not(:disabled)){background:#74283c14}
.account-page :deep(button:disabled){opacity:.6;cursor:wait}
.account-page :deep(:is(input,select,textarea,button,summary):focus-visible){outline:2px solid #74283c;outline-offset:3px}

/* Profile: portrait on the left leaf, ownership lines on the right. */
.flyleaf{display:grid;grid-template-columns:310px minmax(0,1fr);background-color:#fcfaf5;border:1px solid #d7c7b3;box-shadow:0 14px 26px -22px #2b1f1799}
.flyleaf-photo{display:grid;place-items:center;padding:40px 24px;border-right:1px solid #d7c7b3;background-image:linear-gradient(90deg,transparent 82%,#2b1f1712)}
.flyleaf-photo :deep(.user-avatar){scale:1.35;margin:26px 0 30px}
.flyleaf-lines{display:grid;gap:22px;min-width:0;padding:40px 44px 44px}
.flyleaf h2{margin:0;font:italic 400 27px/1.2 'IM Fell English',Georgia,serif;color:#74283c}
.flyleaf label{display:grid;gap:2px;font:600 16px/1.4 'Crimson Text',Georgia,serif;color:#5c4d41}
.flyleaf :is(input,textarea){width:100%;border:0;border-bottom:1px solid #a08b6b;background:transparent;color:#1f2a44;border-radius:0;font:20px/1.3 'Crimson Text',Georgia,serif}
.flyleaf input{min-height:44px}
.flyleaf textarea{resize:vertical;min-height:140px;border:0;line-height:34px;background:repeating-linear-gradient(transparent 0 33px,#a08b6b88 33px 34px) local}
.flyleaf .owner input{min-height:58px;font:600 38px/1.2 Caveat,cursive}
.flyleaf ::placeholder{color:#74675a;opacity:1}
.flyleaf p{margin:0;font:16px/1.45 'Crimson Text',Georgia,serif;color:#6b5a48}
.flyleaf #zone-help{margin-top:-16px}
.owner-mail span{color:#392d28;overflow-wrap:anywhere}
@media(max-width:760px){
 .account-page{padding:28px 16px 56px}
 .ledger .account-card{grid-template-columns:minmax(0,1fr)}
 .account-card :deep(.card-heading){padding:24px 20px 0;border:0}
 .account-card :deep(.card-body){padding:18px 20px 28px}
 .flyleaf{grid-template-columns:minmax(0,1fr)}.flyleaf-photo{border:0;border-bottom:1px solid #d7c7b3;padding:14px;background-image:none}.flyleaf-lines{padding:26px 20px 30px}
}
</style>

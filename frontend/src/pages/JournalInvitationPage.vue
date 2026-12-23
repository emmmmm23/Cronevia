<script setup lang="ts">
import {onMounted,ref} from 'vue'
import {RouterLink,useRouter,useRoute} from 'vue-router'
import BookShell from '@/components/auth/BookShell.vue'
import {useAuthStore} from '@/stores/auth'
import {finishInvitationExchange} from '@/services/invitation-boot'
import {invitationRequest,type InviteContext} from '@/services/shared-journals'
import {invitationAuthDestination,journalDestination} from '@/services/journal-routes'
const auth=useAuthStore(),router=useRouter(),route=useRoute(),context=ref<InviteContext|null>(null),busy=ref(false),error=ref('')
const messages:Record<string,string>={invalid:'This invitation is missing or invalid. Ask the owner for a new link.',expired:'This invitation has expired. Ask the owner for a new link.',revoked:'The owner has revoked this invitation.',used:'This invitation has already been used. It cannot restore access after someone leaves or is removed.',unavailable:'This journal is no longer available.'}
async function check(){busy.value=true;error.value='';try{await finishInvitationExchange();context.value=await invitationRequest('context');if(route.query.invitation&&['pending','member'].includes(context.value.status)&&route.query.invitation!==context.value.invitation_id){context.value={status:'invalid'};error.value='Another invitation was opened in this browser. Reopen this journal’s original invitation link.';return}if(context.value.status==='member'&&context.value.journal_id)await router.replace(journalDestination(context.value.journal_id))}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
async function accept(){if(!auth.isAuthenticated||!context.value?.invitation_id||busy.value)return;busy.value=true;error.value='';try{const result=await invitationRequest('accept',context.value.invitation_id);if(['accepted','member'].includes(result.status)&&result.journal_id)await router.replace(journalDestination(result.journal_id));else context.value=result}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
onMounted(check)
</script>
<template>
 <BookShell>
  <header><h1>An invitation to turn the pages.</h1></header>
  <div class="book-stack">
   <p v-if="busy" role="status">{{context?'Keeping your place…':'Checking your invitation…'}}</p>
   <template v-if="error"><p role="alert">{{error}}</p><button class="book-submit" :disabled="busy" @click="check">Try again</button></template>
   <template v-if="context?.status==='pending'">
    <!-- The bookplate pasted inside the shared journal's cover. -->
    <div class="bookplate">
     <h2 v-if="context.journal_title">{{context.journal_title}}</h2>
     <p>You’re invited as {{context.role==='editor'?'an':'a'}} <strong>{{context.role==='editor'?'Editor':'Viewer'}}</strong></p>
    </div>
    <p>{{context.role==='editor'?'You can read, add and edit shared entries. You cannot manage sharing or delete entries.':'You can read shared entries and their journal attachments.'}}</p>
    <p class="scope">Private entries, unfinished drafts, archived entries, personal trackers, trips and account details stay with their owner. The link works for one person and expires after seven days.</p>
    <template v-if="!auth.isAuthenticated">
     <p>Sign in to review and accept. Opening this link does not join the journal.</p>
     <RouterLink class="book-submit" :to="invitationAuthDestination(false,context.invitation_id)">Sign in</RouterLink>
     <RouterLink class="second" :to="invitationAuthDestination(true,context.invitation_id)">Create an account</RouterLink>
    </template>
    <template v-else><p>Accept using your current signed-in account. You can leave this journal later.</p><button class="book-submit" :disabled="busy" @click="accept">Accept invitation</button></template>
   </template>
   <p v-else-if="context&&context.status!=='member'" role="status">{{messages[context.status]||'This invitation cannot be accepted.'}}</p>
  </div>
  <p class="book-switch"><RouterLink :to="auth.isAuthenticated?journalDestination():{name:'landing'}">{{auth.isAuthenticated?'Back to my journals':'Back to Cronevia'}}</RouterLink></p>
 </BookShell>
</template>
<style scoped>
.bookplate{padding:22px 18px;text-align:center;color:#253b35;background:#f7eed8;border:1px solid #86344b;outline:1px solid #86344b;outline-offset:-6px;color-scheme:light;overflow-wrap:anywhere}
.bookplate h2{margin:0 0 6px;font:400 27px/1.2 'IM Fell English',Georgia,serif}
.bookplate p{font:italic 17px/1.4 'Crimson Text',Georgia,serif}
.book-stack p{margin:0;overflow-wrap:anywhere}
.scope{padding:14px 0;border-block:1px solid var(--line);font-size:14px;color:var(--muted)}
.second{display:grid;place-items:center;min-height:44px}
</style>

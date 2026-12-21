<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import JoinForm from './JoinForm.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { message } from '../../lib/api/client'
import { auth as authApi } from '../../lib/api/server'
import { hashQuery, signOut, user } from '../../lib/api/session'

const busy = ref<'' | 'yes'>('')

const q = hashQuery()
const joining = q.get('account') ?? ''
const token = q.get('invite') ?? q.get('token') ?? ''
const problem = ref('')

onMounted(() => {
  if (token && !user.value) go(`signup?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(q.get('email') ?? '')}`)
})

async function join() {
  busy.value = 'yes'
  problem.value = ''
  try {
    const r = await authApi.acceptInvite(token)
    toast({ title: `You joined ${r.server.name}`, body: 'It is on your home page now.' })
    go('home')
  } catch (e) {
    busy.value = ''
    problem.value = message(e)
  }
}

function accept() {
  if (token && user.value) join()
  else go('home')
}
const decline = () => go('home')
</script>

<template>
  <JoinForm v-if="joining" :token="joining" />
  <AuthShell v-else-if="token && user" title="Join this server?" :sub="`The invite was sent to ${q.get('email') || user.email}. Accepting adds the server to your home page with the access the owner picked.`">
    <template #art><Ico name="mail" class="mb-5 text-[26px] text-accent" /></template>
    <p v-if="problem" class="mb-4 flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ problem }}</p>
    <div class="flex gap-2">
      <button class="btn btn-quiet h-10 justify-center px-4" :disabled="!!busy" @click="decline">Not now</button>
      <button class="btn btn-primary h-10 flex-1 justify-center" :disabled="!!busy" @click="accept"><Spin v-if="busy === 'yes'" />Accept and join</button>
    </div>
    <p class="mt-6 text-[12.5px] text-ink-3">
      Signed in as {{ user.username }}.
      <button class="font-medium text-ink hover:text-accent" @click="signOut">Not you?</button>
    </p>
  </AuthShell>
  <AuthShell v-else title="Open the link in your invite" sub="Server owners invite you by email. The link sets up your account and adds you to the server. Already have an account? The server is waiting on your home page.">
    <template #art><Ico name="mail" class="mb-5 text-[26px] text-accent" /></template>
    <div class="grid gap-2">
      <button class="btn btn-primary h-10 w-full justify-center" @click="accept">Go to my servers</button>
      <button class="btn btn-quiet h-10 w-full justify-center" @click="go('signup')">Create an account</button>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import Head from '../../components/ui/Head.vue'
import LoaderIcon from '../../components/ui/LoaderIcon.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { live, message } from '../../lib/api/client'
import { auth as authApi } from '../../lib/api/server'
import { hashQuery, signOut, user } from '../../lib/api/session'

const can: { i: IconRole; n: string; d: string }[] = [
  { i: 'console', n: 'Console', d: 'Read the log and send commands' },
  { i: 'play', n: 'Power', d: 'Start, stop and restart' },
  { i: 'files', n: 'Files', d: 'Open, edit and upload' },
  { i: 'backups', n: 'Backups', d: 'Make and restore, not delete' },
  { i: 'players', n: 'Players', d: 'Whitelist, kick and ban' },
]
const cannot = ['Settings and startup', 'Users and invites', 'Deleting the server']
const busy = ref<'' | 'yes' | 'no'>('')

const q = live ? hashQuery() : new URLSearchParams()
const token = q.get('invite') ?? q.get('token') ?? ''
const problem = ref('')

onMounted(() => {
  if (live && token && !user.value) go(`signup?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(q.get('email') ?? '')}`)
})

async function acceptLive() {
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
  if (live) return token && user.value ? acceptLive() : go('home')
  busy.value = 'yes'
  setTimeout(() => {
    toast({ title: 'You joined Survival SMP', body: 'It is on your home page now.' })
    go('home')
  }, 900)
}
function decline() {
  if (live) return go('home')
  busy.value = 'no'
  setTimeout(() => {
    toast({ title: 'Invite declined', body: 'We let Mara know.' })
    go('home')
  }, 600)
}
</script>

<template>
  <AuthShell v-if="live && token && user" title="Join this server?" :sub="`The invite was sent to ${q.get('email') || user.email}. Accepting adds the server to your home page with the access the owner picked.`">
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
  <AuthShell v-else-if="live" title="Open the link in your invite" sub="Server owners invite you by email. The link sets up your account and adds you to the server. Already have an account? The server is waiting on your home page.">
    <template #art><Ico name="mail" class="mb-5 text-[26px] text-accent" /></template>
    <div class="grid gap-2">
      <button class="btn btn-primary h-10 w-full justify-center" @click="accept">Go to my servers</button>
      <button class="btn btn-quiet h-10 w-full justify-center" @click="go('signup')">Create an account</button>
    </div>
  </AuthShell>
  <AuthShell v-else :width="400" title="Mara invited you to Survival SMP">
    <template #art>
      <div class="mb-6 flex items-center">
        <Head name="mara" :size="40" class="rounded-full ring-[3px] ring-ground" />
        <span class="-ml-2 grid size-10 place-items-center rounded-full bg-ground ring-[3px] ring-ground"><LoaderIcon name="paper" :size="40" class="!rounded-full" /></span>
      </div>
    </template>
    <template #sub />
    <p class="-mt-5 text-[14px] leading-[21px] text-ink-2">You will join the people on <span class="font-mono text-[13px] text-ink">play.example.net</span>. Here is what you can do.</p>

    <ul class="mt-6 divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <li v-for="c in can" :key="c.n" class="flex items-center gap-3 px-3.5 py-2.5">
        <Ico :name="c.i" class="text-[15px] text-ink-3" />
        <span class="w-[70px] shrink-0 text-[13px] font-medium">{{ c.n }}</span>
        <span class="min-w-0 flex-1 truncate text-[12.5px] text-ink-2">{{ c.d }}</span>
        <Ico name="check" class="text-[14px] text-good" />
      </li>
    </ul>
    <p class="mt-4 flex items-start gap-2 text-[12.5px] leading-[19px] text-ink-3">
      <Ico name="lock" class="mt-0.5 text-[13px]" />
      <span>No access to {{ cannot.join(', ').toLowerCase() }}. Mara can change this later.</span>
    </p>

    <div class="mt-7 flex gap-2">
      <button class="btn btn-quiet h-10 justify-center px-4" :disabled="!!busy" @click="decline"><Spin v-if="busy === 'no'" />Decline</button>
      <button class="btn btn-primary h-10 flex-1 justify-center" :disabled="!!busy" @click="accept"><Spin v-if="busy === 'yes'" />Accept and join</button>
    </div>
    <p class="mt-6 flex items-center gap-2 text-[12.5px] text-ink-3">
      <span class="grid size-5 place-items-center rounded-full bg-ink text-[9px] font-semibold text-ground">LZ</span>
      Signed in as luckyz.
      <button class="font-medium text-ink hover:text-accent" @click="go('login')">Not you?</button>
    </p>
  </AuthShell>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/app/route'
import { me } from '../../lib/app/data'
import { toast } from '../../lib/toast'
import { ApiError, message } from '../../lib/api/client'
import { auth } from '../../lib/api/server'
import { enter, hashQuery, signedIn, user } from '../../lib/api/session'
import { accountApi } from '../../lib/api/account'

const wait = ref(0)
const checking = ref(false)
const token = hashQuery().get('token') ?? ''
const failed = ref('')

const pass = ref('')
const wanted = ref('')
const wrong = ref('')

async function confirmLink(password?: string) {
  checking.value = true
  wrong.value = ''
  try {
    const r = await auth.verify(token, password)
    if ('needsPassword' in r) return void ((wanted.value = r.username), (checking.value = false))
    if ('user' in r) {
      toast({ title: 'Your account is ready' })
      return void enter(r.user)
    }
    toast({ title: 'Email confirmed' })
    if (!user.value) return go('login')
    if (user.value.id === r.id) signedIn(r)
    go('home')
  } catch (e) {
    checking.value = false
    if (wanted.value && e instanceof ApiError && e.field === 'password') return void (wrong.value = e.message)
    failed.value = message(e)
  }
}

async function recheck() {
  checking.value = true
  try {
    const u = await auth.me()
    signedIn(u)
    if (u.emailVerified) {
      toast({ title: 'Email verified', body: 'Your account is ready.' })
      return go('home')
    }
    toast({ title: 'Not verified yet', body: 'Open the link in the email we sent, then try again.', tone: 'info' })
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return go('login')
    toast({ title: 'Could not check', body: message(e), tone: 'bad' })
  } finally {
    checking.value = false
  }
}
let t: ReturnType<typeof setInterval> | undefined

function cooldown(s = 45) {
  wait.value = s
  clearInterval(t)
  t = setInterval(() => (wait.value > 0 ? wait.value-- : clearInterval(t)), 1000)
}
async function resend() {
  cooldown()
  try {
    await accountApi.resendVerification()
    toast({ title: 'Sent a new link', body: me.email })
  } catch (e) {
    wait.value = 0
    if (e instanceof ApiError && e.status === 401) return go('login')
    toast({ title: 'Could not send it', body: message(e), tone: 'bad' })
  }
}
async function quiet() {
  try {
    const u = await auth.me()
    if (!u.emailVerified) return
    clearInterval(poll)
    signedIn(u)
    toast({ title: 'Email verified', body: 'Your account is ready.' })
    go('home')
  } catch {}
}
let poll: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  if (token) return void confirmLink()
  cooldown(20)
  poll = setInterval(() => document.visibilityState === 'visible' && quiet(), 5000)
})
onBeforeUnmount(() => (clearInterval(t), clearInterval(poll)))
</script>

<template>
  <AuthShell v-if="token && wanted && !failed" title="One last step" :sub="`Type the password you chose for ${wanted}. That proves the account is yours.`">
    <form class="grid gap-4" @submit.prevent="pass && confirmLink(pass)">
      <Field label="Password" :error="wrong || undefined"><Password v-model="pass" /></Field>
      <button class="btn btn-primary h-10 w-full justify-center" :disabled="!pass || checking"><Spin v-if="checking" />Finish my account</button>
    </form>
  </AuthShell>
  <AuthShell v-else-if="token" :title="failed ? 'That link did not work' : 'Checking your link'" :sub="failed || 'One moment.'">
    <template #art><Ico :name="failed ? 'info' : 'inbox'" class="mb-5 text-[26px]" :class="failed ? 'text-bad' : 'text-accent'" /></template>
    <div v-if="!failed" class="flex items-center gap-2 text-[13px] text-ink-2"><Spin :size="13" />Confirming your email address</div>
    <button v-else class="btn btn-primary h-10 w-full justify-center" @click="go('login')">Sign in</button>
  </AuthShell>
  <AuthShell v-else title="Check your inbox">
    <template #art><Ico name="inbox" class="mb-5 text-[26px] text-accent" /></template>
    <p class="-mt-5 text-[14px] leading-[21px] text-ink-2">We sent a link to <span class="font-medium text-ink">{{ me.email }}</span>. Open it on any device to verify your email.</p>

    <div class="mt-7 grid grid-cols-2 gap-2">
      <a href="https://mail.google.com" target="_blank" rel="noreferrer" class="btn btn-quiet h-10 justify-center"><Ico name="popout" class="text-[14px] text-ink-3" />Open Gmail</a>
      <a href="https://outlook.live.com" target="_blank" rel="noreferrer" class="btn btn-quiet h-10 justify-center"><Ico name="popout" class="text-[14px] text-ink-3" />Open Outlook</a>
    </div>

    <div class="mt-6 flex items-center gap-3 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)]">
      <span class="relative flex size-2"><span class="absolute inset-0 animate-ping rounded-full bg-accent/40" /><span class="relative size-2 rounded-full bg-accent" /></span>
      <span class="flex-1 text-[13px] text-ink-2">This page moves on by itself once you click the link.</span>
    </div>

    <div class="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]">
      <button class="num font-medium text-ink hover:text-accent disabled:font-normal disabled:text-ink-3" :disabled="wait > 0" @click="resend">{{ wait > 0 ? `Send again in ${wait}s` : 'Send again' }}</button>
      <button class="ml-auto flex items-center gap-1.5 text-ink-3 hover:text-ink" @click="recheck"><Spin v-if="checking" :size="12" />I clicked it</button>
    </div>
  </AuthShell>
</template>

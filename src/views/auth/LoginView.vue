<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Brand from '../../shell/ui/Brand.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import Turnstile from '../../shell/ui/Turnstile.vue'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { api, live, message } from '../../lib/api/client'
import type { AuthMethods } from '../../lib/api/contract'
import { auth } from '../../lib/api/server'
import { enter, hashQuery } from '../../lib/api/session'
import { passkeySignIn } from '../../lib/api/account'

const user = ref('')
const pass = ref('')
const keep = ref(true)
const busy = ref<'' | 'form' | 'passkey'>('')
const oauthErrors: Record<string, string> = {
  oauth_unavailable: 'That sign-in method is not set up on this panel.',
  oauth_denied: 'The sign-in was cancelled.',
  oauth_state: 'That sign-in took too long. Try again.',
  oauth_failed: 'We could not finish signing you in. Try again.',
  oauth_not_linked: 'No account is linked to that login yet. Sign in with your password and link it under Account.',
  oauth_no_email: 'That account has no verified email address we can use.',
  oauth_email_taken: 'An account with that email already exists. Sign in with your password, then link it.',
  sso_required: 'Your organisation signs in through single sign-on. Use the button below.',
  sso_unavailable: 'Single sign-on is not set up on this panel.',
  sso_denied: 'The sign-in was cancelled.',
  sso_state: 'That sign-in took too long. Try again.',
  sso_failed: 'We could not finish signing you in. Try again.',
  sso_domain: 'Your email domain is not allowed to sign in here.',
  sso_unverified: 'Your identity provider has not verified that email address.',
  sso_no_email: 'Your identity provider did not send an email address.',
  suspended: 'This account is suspended.',
}
const error = ref(live ? (oauthErrors[hashQuery().get('error') ?? ''] ?? '') : '')

async function signIn() {
  try {
    const r = await auth.login(user.value.trim(), pass.value, keep.value)
    if (r.twoFactor) go('2fa')
    else enter(r.user)
  } catch (e) {
    busy.value = ''
    error.value = message(e)
  }
}

function submit() {
  error.value = ''
  if (!user.value || !pass.value) return (error.value = 'Enter your email or username and your password.')
  busy.value = 'form'
  if (live) return signIn()
  setTimeout(() => {
    busy.value = ''
    if (pass.value.length < 4) error.value = 'That password does not match. Try again or reset it.'
    else go('2fa')
  }, 900)
}

async function passkeyLive() {
  error.value = ''
  busy.value = 'passkey'
  try {
    const r = await passkeySignIn()
    if (r.twoFactor) go('2fa')
    else enter(r.user)
  } catch (e) {
    const n = (e as Error)?.name
    error.value = n === 'NotAllowedError' || n === 'AbortError' ? 'The passkey request was cancelled or timed out.' : message(e)
  } finally {
    busy.value = ''
  }
}

function passkey() {
  if (live) return void passkeyLive()
  busy.value = 'passkey'
  setTimeout(() => {
    busy.value = ''
    toast({ title: 'Signed in with your passkey', body: 'Welcome back, luckyz.' })
    go('home')
  }, 1200)
}

const sample: AuthMethods = { password: true, passkey: true, oauth: ['discord', 'github', 'google'], sso: [{ id: 'oidc', name: 'Sign in with Authentik' }], registration: 'open' }
const methods = ref<AuthMethods | null>(live ? null : sample)
onMounted(async () => {
  if (!live) return
  try {
    methods.value = await api.get<AuthMethods>('/auth/methods', undefined, { quiet401: true })
  } catch {
    methods.value = { ...sample, sso: [] }
  }
})
const socials = computed(() => [
  { id: 'discord', n: 'Discord' },
  { id: 'github', n: 'GitHub' },
  { id: 'google', n: 'Google' },
].filter((x) => !methods.value || methods.value.oauth.includes(x.id as 'discord')))
const sso = computed(() => methods.value?.sso ?? [])

function single(id: string, name: string) {
  if (live) return void (location.href = `/api/auth/sso/${id}`)
  toast({ title: name, body: 'You will come back here once your identity provider signs you in.', tone: 'info' })
}

function social(n: string) {
  if (live) return void (location.href = `/api/auth/oauth/${n.toLowerCase()}`)
  toast({ title: `Opening ${n}`, body: 'You will come back here once you approve.', tone: 'info' })
}
</script>

<template>
  <AuthShell title="Welcome back" sub="Sign in to manage your servers.">
    <template #top>
      <span class="hidden text-[13px] text-ink-3 sm:inline">New here?</span>
      <button class="btn btn-quiet h-8" @click="go('signup')">Create an account</button>
    </template>

    <form class="grid gap-4" @submit.prevent="submit">
      <Field label="Email or username">
        <input v-model="user" class="field h-10 text-[13.5px]" placeholder="you@example.com" autocomplete="username" />
      </Field>
      <Field label="Password">
        <template #aside><button type="button" class="text-[12.5px] text-ink-3 hover:text-ink" @click="go('forgot')">Forgot?</button></template>
        <Password v-model="pass" />
      </Field>
      <p v-if="error" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ error }}</p>
      <Check v-model="keep" label="Keep me signed in for 30 days" />
      <Turnstile />
      <button class="btn btn-primary mt-1 h-10 w-full justify-center text-[13.5px]" :disabled="!!busy">
        <Spin v-if="busy === 'form'" />
        {{ busy === 'form' ? 'Signing in' : 'Continue' }}
      </button>
    </form>

    <div class="my-6 flex items-center gap-3 text-[12px] text-ink-3">
      <span class="h-px flex-1 bg-line" />or<span class="h-px flex-1 bg-line" />
    </div>

    <div class="grid gap-2">
      <button v-for="m in sso" :key="m.id" class="btn btn-quiet h-10 w-full justify-center" :disabled="!!busy" @click="single(m.id, m.name)">
        <Ico name="shield" class="text-[15px]" />
        {{ m.name }}
      </button>
      <button class="btn btn-quiet h-10 w-full justify-center" :disabled="!!busy" @click="passkey">
        <Spin v-if="busy === 'passkey'" />
        <Ico v-else name="fingerprint" class="text-[16px]" />
        Sign in with a passkey
      </button>
      <div v-if="socials.length" class="grid gap-2" :class="socials.length === 3 ? 'grid-cols-3' : socials.length === 2 ? 'grid-cols-2' : 'grid-cols-1'">
        <button v-for="o in socials" :key="o.id" class="btn btn-quiet h-10 justify-center px-2" @click="social(o.n)"><Brand :name="o.id as 'discord'" />{{ o.n }}</button>
      </div>
    </div>

    <p class="mt-8 text-center text-[12.5px] leading-[19px] text-ink-3">
      Got an invite from a server owner?
      <button class="font-medium text-ink hover:text-accent" @click="go('invite')">Open your invite</button>
    </p>
  </AuthShell>
</template>

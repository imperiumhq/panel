<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Brand from '../../shell/ui/Brand.vue'
import Captcha from '../../shell/ui/Captcha.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/app/route'
import { message } from '../../lib/api/client'
import { loadMethods, methods } from '../../lib/api/methods'
import { auth } from '../../lib/api/server'
import { enter, hashQuery } from '../../lib/api/session'
import { passkeySignIn } from '../../lib/api/account'
import { demo, enterDemo } from '../../lib/api/demo'

const user = ref('')
const pass = ref('')
const keep = ref(true)
const busy = ref<'' | 'form' | 'passkey' | 'demo'>('')
const oauthErrors: Record<string, string> = {
  oauth_unavailable: 'That sign-in method is not set up on this panel.',
  oauth_denied: 'The sign-in was cancelled.',
  oauth_state: 'That sign-in took too long. Try again.',
  oauth_failed: 'We could not finish signing you in. Try again.',
  oauth_not_linked: 'No account is linked to that login yet. Sign in with your password and connect it under Account.',
  oauth_no_email: 'That account has no verified email address we can use.',
  oauth_email_taken: 'An account with that email already exists. Sign in with your password, then connect it under Account.',
  oauth_invited: 'You have an invite waiting. Open the link in that email first, then connect this login under Account.',
  sso_required: 'Your organisation signs in through single sign-on. Use the button below.',
  sso_unavailable: 'Single sign-on is not set up on this panel.',
  sso_denied: 'The sign-in was cancelled.',
  sso_state: 'That sign-in took too long. Try again.',
  sso_failed: 'We could not finish signing you in. Try again.',
  sso_domain: 'Your email domain is not allowed to sign in here.',
  sso_unverified: 'Your identity provider has not verified that email address.',
  sso_email_taken: 'An account with that email already exists and can not be linked by itself. Sign in with your password, or ask an admin.',
  sso_no_email: 'Your identity provider did not send an email address.',
  suspended: 'This account is suspended.',
}
const error = ref(oauthErrors[hashQuery().get('error') ?? ''] ?? '')

async function signIn() {
  try {
    const r = await auth.login(user.value.trim(), pass.value, keep.value, captcha.value)
    if (r.twoFactor) go('2fa')
    else enter(r.user)
  } catch (e) {
    busy.value = ''
    error.value = message(e)
    check.value?.reset()
  }
}

function submit() {
  error.value = ''
  if (!user.value || !pass.value) return (error.value = 'Enter your email or username and your password.')
  if (methods.value?.captcha && !captcha.value) return (error.value = 'Finish the bot check first.')
  busy.value = 'form'
  signIn()
}

async function passkey() {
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

watch(
  () => demo.on,
  (on) => {
    if (!on) return
    user.value ||= demo.username
    pass.value ||= demo.password
  },
  { immediate: true },
)

async function tryDemo() {
  error.value = ''
  busy.value = 'demo'
  try {
    const r = await enterDemo()
    if (!r.twoFactor) enter(r.user)
  } catch (e) {
    busy.value = ''
    error.value = message(e)
  }
}

const captcha = ref('')
const check = ref<InstanceType<typeof Captcha>>()
onMounted(async () => {
  if ((await loadMethods()).setup) go('claim')
})
const socials = computed(() => [
  { id: 'discord', n: 'Discord' },
  { id: 'github', n: 'GitHub' },
  { id: 'google', n: 'Google' },
].filter((x) => !!methods.value?.oauth.includes(x.id as 'discord')))
const sso = computed(() => methods.value?.sso ?? [])

function single(id: string) {
  location.href = `/api/auth/sso/${id}`
}

function social(n: string) {
  location.href = `/api/auth/oauth/${n.toLowerCase()}`
}
</script>

<template>
  <AuthShell title="Welcome back" sub="Sign in to manage your servers.">
    <template v-if="!demo.on && methods?.registration === 'open'" #top>
      <span class="hidden text-[13px] text-ink-3 sm:inline">New here?</span>
      <button class="btn btn-quiet h-8" @click="go('signup')">Create an account</button>
    </template>

    <div v-if="demo.on" class="mb-5 grid gap-3">
      <p class="text-[13.5px] leading-[20px] text-ink">This is the public demo. Anyone can use it, nothing you do leaves this page, and the data resets every hour.</p>
      <button type="button" class="btn btn-primary h-10 w-full justify-center text-[13.5px]" :disabled="!!busy" @click="tryDemo">
        <Spin v-if="busy === 'demo'" />
        {{ busy === 'demo' ? 'Opening the demo' : 'Enter the demo' }}
      </button>
    </div>

    <form class="grid gap-3.5" @submit.prevent="submit">
      <Field label="Email or username">
        <input v-model="user" class="field h-10 text-[13.5px]" placeholder="you@example.com" autocomplete="username" />
      </Field>
      <Field label="Password">
        <template v-if="!demo.on" #aside><button type="button" class="text-[12.5px] text-ink-3 hover:text-ink" @click="go('forgot')">Forgot?</button></template>
        <Password v-model="pass" />
      </Field>
      <p v-if="error" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ error }}</p>
      <Captcha v-if="methods?.captcha" ref="check" v-model="captcha" :site-key="methods.captcha.siteKey" action="login" />
      <Check v-model="keep" label="Keep me signed in for 30 days" />
      <button class="btn mt-1 h-10 w-full justify-center text-[13.5px]" :class="demo.on ? 'btn-quiet' : 'btn-primary'" :disabled="!!busy">
        <Spin v-if="busy === 'form'" />
        {{ busy === 'form' ? 'Signing in' : 'Continue' }}
      </button>
    </form>

    <template v-if="!demo.on">
      <div class="my-5 flex items-center gap-3 text-[12px] text-ink-2">
        <span class="h-px flex-1 bg-line" />or<span class="h-px flex-1 bg-line" />
      </div>

      <div class="grid gap-2">
        <div class="grid gap-2" :class="sso.length === 1 && 'sm:grid-cols-2'">
          <button v-for="m in sso" :key="m.id" class="btn btn-quiet h-10 w-full justify-center" :disabled="!!busy" @click="single(m.id)">
            <Ico name="shield" class="text-[15px]" />
            <span class="truncate">{{ m.name }}</span>
          </button>
          <button class="btn btn-quiet h-10 w-full justify-center" :disabled="!!busy" @click="passkey">
            <Spin v-if="busy === 'passkey'" />
            <Ico v-else name="fingerprint" class="text-[16px]" />
            <span v-if="sso.length === 1" class="sm:hidden">Sign in with a passkey</span>
            <span :class="sso.length === 1 && 'hidden sm:inline'">{{ sso.length === 1 ? 'Use a passkey' : 'Sign in with a passkey' }}</span>
          </button>
        </div>
        <div v-if="socials.length" class="grid gap-2" :class="socials.length === 3 ? 'grid-cols-3' : socials.length === 2 ? 'grid-cols-2' : 'grid-cols-1'">
          <button v-for="o in socials" :key="o.id" class="btn btn-quiet h-10 justify-center px-2" @click="social(o.n)"><Brand :name="o.id as 'discord'" />{{ o.n }}</button>
        </div>
      </div>

      <p class="mt-6 text-center text-[12.5px] leading-[19px] text-ink-2">
        Got an invite from a server owner?
        <button class="font-medium text-ink hover:text-accent" @click="go('invite')">Open your invite</button>
      </p>
    </template>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Captcha from '../../shell/ui/Captcha.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import Strength from '../../shell/ui/Strength.vue'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { me } from '../../lib/app/data'
import { ApiError, message } from '../../lib/api/client'
import { loadMethods, methods } from '../../lib/api/methods'
import { auth } from '../../lib/api/server'
import { hashQuery, signedIn, user } from '../../lib/api/session'

const linked = hashQuery()
const invite = linked.get('invite') ?? ''
const name = ref('')
const email = ref(linked.get('email') ?? '')
const error = ref('')
const nameError = ref('')
const sent = ref(false)
const captcha = ref('')
const check = ref<InstanceType<typeof Captcha>>()
const closed = computed(() => !!methods.value && !invite && methods.value.registration !== 'open')
onMounted(loadMethods)
onMounted(() => invite && user.value && go(`invite?invite=${encodeURIComponent(invite)}&email=${encodeURIComponent(email.value)}`))
const pass = ref('')
const busy = ref(false)

const nameOk = computed(() => name.value.length >= 3 && /^[a-z0-9_.-]+$/i.test(name.value))
const emailBad = computed(() => email.value.length > 3 && !/^\S+@\S+\.\S+$/.test(email.value))
const ready = computed(() => nameOk.value && !emailBad.value && email.value && pass.value.length >= 10 && (!methods.value?.captcha || captcha.value))

async function register() {
  try {
    const r = await auth.register({ username: name.value.trim(), email: email.value.trim(), password: pass.value, captcha: captcha.value, ...(invite ? { invite } : {}) })
    if ('confirm' in r) return void (sent.value = true)
    if (!r.twoFactor) signedIn(r.user)
    me.email = email.value.trim()
    if (!r.twoFactor && r.server) toast({ title: `You joined ${r.server.name}`, body: 'It is on your home page now.' })
    go(r.twoFactor || r.user.emailVerified ? 'home' : 'verify')
  } catch (e) {
    busy.value = false
    check.value?.reset()
    if (e instanceof ApiError && (e.field === 'username' || /username/i.test(e.message))) nameError.value = e.message
    else error.value = message(e)
  }
}

function submit() {
  if (!ready.value) return
  error.value = ''
  nameError.value = ''
  busy.value = true
  register()
}
</script>

<template>
  <AuthShell v-if="sent" title="Check your inbox">
    <template #art><Ico name="inbox" class="mb-5 text-[26px] text-accent" /></template>
    <p class="-mt-5 text-[14px] leading-[21px] text-ink-2">We sent an email to <span class="font-medium text-ink">{{ email.trim() }}</span>. Open the link in it and type the password you just chose. That finishes your account.</p>
    <p class="mt-6 text-[12.5px] leading-[19px] text-ink-2">Nothing yet? Check spam, or <button class="font-medium text-ink hover:text-accent" @click="((sent = false), (busy = false))">go back and check the address</button>.</p>
  </AuthShell>
  <AuthShell v-else-if="closed" :title="methods?.registration === 'invite' ? 'You need an invite' : 'Sign-ups are closed'" :sub="methods?.registration === 'invite' ? 'This panel takes new people by invite. Open the link in the email you got.' : 'Ask an admin of this panel for an account.'">
    <button class="btn btn-primary h-10 w-full justify-center" @click="go('login')">Back to sign in</button>
  </AuthShell>
  <AuthShell v-else title="Create your account" sub="It takes a minute. You can add servers right after.">
    <template #top>
      <span class="hidden text-[13px] text-ink-3 sm:inline">Have an account?</span>
      <button class="btn btn-quiet h-8" @click="go('login')">Sign in</button>
    </template>

    <form class="grid gap-4" @submit.prevent="submit">
      <Field label="Username" :error="nameError || undefined" hint="Letters, numbers, dots and dashes. Players see this.">
        <label class="field field-wrap h-10 text-[13.5px]">
          <span class="text-ink-3">@</span>
          <input v-model="name" placeholder="steve" autocomplete="username" class="h-full" @input="nameError = ''" />
        </label>
      </Field>
      <Field label="Email" :error="emailBad ? 'Enter a full email, like name@example.com.' : undefined">
        <input v-model="email" class="field h-10 text-[13.5px]" placeholder="you@example.com" autocomplete="email" />
      </Field>
      <Field label="Password">
        <Password v-model="pass" placeholder="Make it a good one" autocomplete="new-password" />
      </Field>
      <Strength :value="pass" />
      <Captcha v-if="methods?.captcha" ref="check" v-model="captcha" :site-key="methods.captcha.siteKey" action="signup" />
      <p v-if="error" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ error }}</p>
      <button class="btn btn-primary mt-1 h-10 w-full justify-center text-[13.5px]" :disabled="!ready || busy">
        <Spin v-if="busy" />
        Create account
      </button>
    </form>
  </AuthShell>
</template>

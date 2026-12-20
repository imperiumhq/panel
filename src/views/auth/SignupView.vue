<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Brand from '../../shell/ui/Brand.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import Strength from '../../shell/ui/Strength.vue'
import Turnstile from '../../shell/ui/Turnstile.vue'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { me } from '../../lib/app/data'
import { ApiError, live, message } from '../../lib/api/client'
import { auth } from '../../lib/api/server'
import { hashQuery, signedIn, user } from '../../lib/api/session'

const linked = live ? hashQuery() : new URLSearchParams()
const invite = linked.get('invite') ?? ''
const name = ref('')
const email = ref(linked.get('email') ?? '')
const error = ref('')
const nameError = ref('')
onMounted(() => live && invite && user.value && go(`invite?invite=${encodeURIComponent(invite)}&email=${encodeURIComponent(email.value)}`))
const pass = ref('')
const terms = ref(false)
const busy = ref(false)

const taken = computed(() => !live && ['admin', 'luckyz', 'root'].includes(name.value.toLowerCase()))
const nameOk = computed(() => name.value.length >= 3 && !taken.value && /^[a-z0-9_.-]+$/i.test(name.value))
const emailBad = computed(() => email.value.length > 3 && !/^\S+@\S+\.\S+$/.test(email.value))
const ready = computed(() => nameOk.value && !emailBad.value && email.value && pass.value.length >= 10 && terms.value)

async function register() {
  try {
    const r = await auth.register({ username: name.value.trim(), email: email.value.trim(), password: pass.value, ...(invite ? { invite } : {}) })
    if (!r.twoFactor) signedIn(r.user)
    me.email = email.value.trim()
    if (!r.twoFactor && r.server) toast({ title: `You joined ${r.server.name}`, body: 'It is on your home page now.' })
    go(r.twoFactor || r.user.emailVerified ? 'home' : 'verify')
  } catch (e) {
    busy.value = false
    if (e instanceof ApiError && (e.field === 'username' || /username/i.test(e.message))) nameError.value = e.message
    else error.value = message(e)
  }
}

function submit() {
  if (!ready.value) return
  error.value = ''
  nameError.value = ''
  busy.value = true
  if (live) return register()
  me.email = email.value
  setTimeout(() => go('verify'), 900)
}
</script>

<template>
  <AuthShell title="Create your account" sub="It takes a minute. You can add servers right after.">
    <template #top>
      <span class="hidden text-[13px] text-ink-3 sm:inline">Have an account?</span>
      <button class="btn btn-quiet h-8" @click="go('login')">Sign in</button>
    </template>

    <div class="grid grid-cols-3 gap-2">
      <button class="btn btn-quiet h-10 justify-center px-2"><Brand name="discord" />Discord</button>
      <button class="btn btn-quiet h-10 justify-center px-2"><Brand name="github" />GitHub</button>
      <button class="btn btn-quiet h-10 justify-center px-2"><Brand name="google" />Google</button>
    </div>
    <div class="my-6 flex items-center gap-3 text-[12px] text-ink-3"><span class="h-px flex-1 bg-line" />or use your email<span class="h-px flex-1 bg-line" /></div>

    <form class="grid gap-4" @submit.prevent="submit">
      <Field label="Username" :error="taken ? 'That name is taken. Try another.' : nameError || undefined" :ok="nameOk && !live ? 'That name is free.' : undefined" hint="Letters, numbers, dots and dashes. Players see this.">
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
      <Check v-model="terms" class="mt-1">I agree to the <a href="#/404" class="text-ink underline decoration-edge underline-offset-2 hover:decoration-ink">terms</a> and the <a href="#/404" class="text-ink underline decoration-edge underline-offset-2 hover:decoration-ink">privacy policy</a></Check>
      <Turnstile />
      <p v-if="error" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ error }}</p>
      <button class="btn btn-primary mt-1 h-10 w-full justify-center text-[13.5px]" :disabled="!ready || busy">
        <Spin v-if="busy" />
        Create account
      </button>
    </form>
  </AuthShell>
</template>

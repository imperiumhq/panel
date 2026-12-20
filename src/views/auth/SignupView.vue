<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import Strength from '../../shell/ui/Strength.vue'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { me } from '../../lib/app/data'
import { ApiError, message } from '../../lib/api/client'
import { auth } from '../../lib/api/server'
import { hashQuery, signedIn, user } from '../../lib/api/session'

const linked = hashQuery()
const invite = linked.get('invite') ?? ''
const name = ref('')
const email = ref(linked.get('email') ?? '')
const error = ref('')
const nameError = ref('')
onMounted(() => invite && user.value && go(`invite?invite=${encodeURIComponent(invite)}&email=${encodeURIComponent(email.value)}`))
const pass = ref('')
const busy = ref(false)

const nameOk = computed(() => name.value.length >= 3 && /^[a-z0-9_.-]+$/i.test(name.value))
const emailBad = computed(() => email.value.length > 3 && !/^\S+@\S+\.\S+$/.test(email.value))
const ready = computed(() => nameOk.value && !emailBad.value && email.value && pass.value.length >= 10)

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
  register()
}
</script>

<template>
  <AuthShell title="Create your account" sub="It takes a minute. You can add servers right after.">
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
      <p v-if="error" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ error }}</p>
      <button class="btn btn-primary mt-1 h-10 w-full justify-center text-[13.5px]" :disabled="!ready || busy">
        <Spin v-if="busy" />
        Create account
      </button>
    </form>
  </AuthShell>
</template>

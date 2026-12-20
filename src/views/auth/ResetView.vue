<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import Strength from '../../shell/ui/Strength.vue'
import { go } from '../../lib/app/route'
import { live, message } from '../../lib/api/client'
import { auth } from '../../lib/api/server'
import { hashQuery } from '../../lib/api/session'

const pass = ref('')
const again = ref('')
const out = ref(true)
const busy = ref(false)
const done = ref(false)
const error = ref('')
const token = live ? (hashQuery().get('token') ?? '') : ''
const mismatch = computed(() => again.value.length > 0 && again.value !== pass.value)
const ready = computed(() => pass.value.length >= 10 && again.value === pass.value)

function save() {
  if (!ready.value) return
  busy.value = true
  error.value = ''
  if (live)
    return auth
      .reset(token, pass.value)
      .then(() => (done.value = true))
      .catch((e) => (error.value = message(e)))
      .finally(() => (busy.value = false))
  setTimeout(() => ((busy.value = false), (done.value = true)), 900)
}
</script>

<template>
  <AuthShell v-if="live && !token && !done" title="Open the link from your email" sub="The reset link carries a code that proves the account is yours. Open it from the email, or ask for a new one.">
    <template #art><Ico name="mail" class="mb-5 text-[26px] text-accent" /></template>
    <button class="btn btn-primary h-10 w-full justify-center" @click="go('forgot')">Send me a new link</button>
  </AuthShell>
  <AuthShell v-else-if="!done" title="Choose a new password" :sub="live ? 'This signs you out on every device.' : 'For luckyz@example.net'">
    <form class="grid gap-4" @submit.prevent="save">
      <Field label="New password"><Password v-model="pass" placeholder="At least 10 characters" autocomplete="new-password" /></Field>
      <Strength :value="pass" />
      <Field label="Type it again" :error="mismatch ? 'These do not match yet.' : undefined" :ok="again && !mismatch ? 'They match.' : undefined">
        <Password v-model="again" placeholder="Same as above" autocomplete="new-password" />
      </Field>
      <Check v-if="!live" v-model="out" label="Sign out of every other device" hint="Recommended if you think someone else knows your password." />
      <p v-if="error" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ error }}</p>
      <button class="btn btn-primary mt-1 h-10 w-full justify-center" :disabled="!ready || busy"><Spin v-if="busy" />Save password</button>
    </form>
  </AuthShell>
  <AuthShell v-else title="Password updated" sub="You can sign in with your new password now.">
    <template #art><Ico name="check" class="mb-5 text-[26px] text-good" /></template>
    <button class="btn btn-primary h-10 w-full justify-center" @click="go('login')">Sign in<Ico name="arrowright" class="text-[15px]" /></button>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { api, ApiError, message } from '../../lib/api/client'
import type { AuthMethods } from '../../lib/api/contract'
import { auth } from '../../lib/api/server'
import { enter } from '../../lib/api/session'
import { go } from '../../lib/app/route'

const code = ref('')
const name = ref('')
const email = ref('')
const pass = ref('')
const busy = ref(false)
const error = ref<{ field: string; text: string } | null>(null)
const ready = computed(() => !!code.value.trim() && !!name.value.trim() && !!email.value.trim() && !!pass.value)
const at = (f: string) => (error.value?.field === f ? error.value.text : '')

onMounted(async () => {
  try {
    if (!(await api.get<AuthMethods>('/auth/methods', undefined, { quiet401: true })).setup) go('login')
  } catch {}
})

async function submit() {
  if (!ready.value || busy.value) return
  error.value = null
  busy.value = true
  try {
    const r = await auth.claim({ code: code.value.trim(), username: name.value.trim(), email: email.value.trim(), password: pass.value })
    if (!r.twoFactor) await enter(r.user)
  } catch (e) {
    error.value = { field: (e instanceof ApiError && e.field) || '', text: message(e) }
    if (e instanceof ApiError && e.code === 'setup_closed') setTimeout(() => go('login'), 2500)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell title="Make the first admin" sub="This panel has no admin yet. The API printed a setup code in its log when it started.">
    <form class="grid gap-3.5" @submit.prevent="submit">
      <Field label="Setup code" :error="at('code')">
        <input v-model="code" class="field h-10 font-mono text-[13.5px] uppercase placeholder:normal-case" placeholder="XXXX-XXXX-XXXX-XXXX" aria-label="Setup code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" autofocus />
      </Field>
      <Field label="Username" :error="at('username')">
        <input v-model="name" class="field h-10 text-[13.5px]" aria-label="Username" autocomplete="username" autocapitalize="none" spellcheck="false" />
      </Field>
      <Field label="Email" :error="at('email')">
        <input v-model="email" type="email" class="field h-10 text-[13.5px]" placeholder="you@example.com" aria-label="Email" autocomplete="email" />
      </Field>
      <Field label="Password" :error="at('password')" hint="8 characters or more.">
        <Password v-model="pass" placeholder="" autocomplete="new-password" />
      </Field>
      <p v-if="error && !['code', 'username', 'email', 'password'].includes(error.field)" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad" role="alert"><Ico name="info" class="mt-px text-[14px]" />{{ error.text }}</p>
      <button class="btn btn-primary mt-1 h-10 w-full justify-center text-[13.5px]" :disabled="!ready || busy"><Spin v-if="busy" />Make the admin account</button>
    </form>
  </AuthShell>
</template>

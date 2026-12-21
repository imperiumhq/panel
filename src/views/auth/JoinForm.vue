<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import Strength from '../../shell/ui/Strength.vue'
import { brand } from '../../lib/brand'
import { go } from '../../lib/app/route'
import { ApiError, message } from '../../lib/api/client'
import { auth } from '../../lib/api/server'
import { enter } from '../../lib/api/session'

const props = defineProps<{ token: string }>()
const state = ref<'loading' | 'ready' | 'gone'>('loading')
const problem = ref('')
const email = ref('')
const username = ref('')
const name = ref('')
const pass = ref('')
const nameError = ref('')
const error = ref('')
const busy = ref(false)
const nameOk = computed(() => /^[a-z0-9_.-]{2,32}$/i.test(username.value.trim()))
const ready = computed(() => nameOk.value && pass.value.length >= 10)

onMounted(async () => {
  try {
    const r = await auth.invite(props.token)
    email.value = r.email
    username.value = r.username
    name.value = r.name
    state.value = 'ready'
  } catch (e) {
    problem.value = message(e)
    state.value = 'gone'
  }
})

async function join() {
  if (!ready.value || busy.value) return
  busy.value = true
  error.value = ''
  nameError.value = ''
  try {
    const r = await auth.joinWith({ token: props.token, username: username.value.trim(), name: name.value.trim(), password: pass.value })
    if (r.twoFactor) go('2fa')
    else await enter(r.user)
  } catch (e) {
    if (e instanceof ApiError && e.field === 'username') nameError.value = e.message
    else error.value = message(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell v-if="state === 'gone'" title="This invite does not work any more" :sub="problem">
    <template #art><Ico name="info" class="mb-5 text-[26px] text-bad" /></template>
    <button class="btn btn-primary h-10 w-full justify-center" @click="go('login')">Go to sign in</button>
  </AuthShell>
  <AuthShell v-else-if="state === 'loading'" title="Opening your invite">
    <div class="flex items-center gap-2 text-[13px] text-ink-2"><Spin :size="13" />One moment</div>
  </AuthShell>
  <AuthShell v-else :title="`Join ${brand.name}`" :sub="`Pick a name and a password for ${email}.`">
    <form class="grid gap-4" @submit.prevent="join">
      <Field label="Username" :error="nameError || (username && !nameOk ? '2 to 32 letters, numbers, dots, dashes or underscores.' : undefined)">
        <input v-model="username" class="field h-10 text-[13.5px]" autocomplete="username" spellcheck="false" @input="nameError = ''" />
      </Field>
      <Field label="Your name" hint="Optional. Shown instead of your username."><input v-model="name" class="field h-10 text-[13.5px]" autocomplete="name" /></Field>
      <Field label="Password"><Password v-model="pass" placeholder="At least 10 characters" autocomplete="new-password" /></Field>
      <Strength :value="pass" />
      <p v-if="error" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ error }}</p>
      <button class="btn btn-primary mt-1 h-10 w-full justify-center" :disabled="!ready || busy"><Spin v-if="busy" />Join</button>
    </form>
  </AuthShell>
</template>

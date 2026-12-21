<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { adminApi } from '../../lib/api/admin'
import { message } from '../../lib/api/client'
import { user } from '../../lib/api/session'
import { clearProblem, draft, have, mailReady, problem, problemAt, saveMail } from './draft'

const m = draft.mail
const keySet = computed(() => !!have.settings?.mail.key.set)
const passSet = computed(() => !!have.settings?.mail.password.set)
const to = ref(user.value?.email ?? '')
const test = ref<'' | 'busy' | 'ok' | 'bad'>('')
const why = ref('')
const fields = ['mail.from', 'mail.key', 'mail.host', 'mail.port', 'mail.user', 'mail.password', 'mail.secure']

watch(
  () => m.secure,
  (now, was) => {
    const usual = { tls: 465, starttls: 587, none: 25 }
    if (m.port === usual[was]) m.port = usual[now]
  },
)
watch(
  () => m.provider,
  () => {
    test.value = ''
    clearProblem()
  },
)

async function send() {
  if (test.value === 'busy') return
  test.value = 'busy'
  if (!(await saveMail())) return (test.value = '')
  try {
    await adminApi.mailTest(to.value.trim() || undefined)
    test.value = 'ok'
  } catch (e) {
    why.value = message(e)
    test.value = 'bad'
  }
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <Field label="Send with"><Seg v-model="m.provider" size="md" :options="[{ id: 'resend', label: 'Resend' }, { id: 'smtp', label: 'SMTP' }]" /></Field>
    <Field label="From" :error="problemAt('mail.from')" hint="An address your provider lets you send from.">
      <input v-model="m.from" class="field h-9" placeholder="Panel <panel@example.com>" aria-label="From address" autocomplete="off" />
    </Field>
    <Field v-if="m.provider === 'resend'" label="Resend API key" :error="problemAt('mail.key')" hint="Make one at resend.com/api-keys. Sending access is enough.">
      <Password v-model="m.key" class="h-9" :tall="false" :placeholder="keySet ? 'Saved. Leave empty to keep it.' : 're_...'" autocomplete="off" aria-label="Resend API key" />
    </Field>
    <template v-else>
      <Field label="Mail server" :error="problemAt('mail.host', 'mail.port', 'mail.secure')">
        <div class="grid grid-cols-[minmax(0,1fr)_84px] gap-2 sm:grid-cols-[minmax(0,1fr)_84px_128px]">
          <input v-model="m.host" class="field h-9 min-w-0" placeholder="smtp.example.com" aria-label="Mail server address" spellcheck="false" />
          <input v-model.number="m.port" type="number" min="1" max="65535" class="field num h-9 min-w-0" aria-label="Port" />
          <Select v-model="m.secure" class="h-9 max-sm:col-span-2" aria-label="Encryption" :options="[{ value: 'starttls', label: 'STARTTLS' }, { value: 'tls', label: 'TLS' }, { value: 'none', label: 'No encryption' }]" />
        </div>
      </Field>
      <div class="grid gap-4 sm:grid-cols-2">
        <Field label="Username" :error="problemAt('mail.user')"><input v-model="m.user" class="field h-9 min-w-0" aria-label="Mail username" autocomplete="off" spellcheck="false" /></Field>
        <Field label="Password" :error="problemAt('mail.password')"><Password v-model="m.password" class="h-9" :tall="false" :placeholder="passSet ? 'Saved. Leave empty to keep it.' : ''" autocomplete="new-password" /></Field>
      </div>
    </template>

    <div class="border-t border-line pt-4">
      <Field label="Send a test to">
        <div class="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <input v-model="to" type="email" class="field h-9 min-w-0" aria-label="Test address" @keydown.enter.prevent="mailReady && send()" />
          <button type="button" class="btn btn-quiet h-9" :disabled="!mailReady || test === 'busy'" @click="send"><Spin v-if="test === 'busy'" /><Ico v-else name="send" class="text-[14px]" />Save and send</button>
        </div>
      </Field>
      <p v-if="test === 'ok' || test === 'bad'" class="mt-2.5 flex items-start gap-2 text-[12.5px] leading-[18px] text-ink" role="status">
        <Ico :name="test === 'ok' ? 'check' : 'warning'" class="mt-px text-[14px]" :class="test === 'ok' ? 'text-good' : 'text-bad'" />
        {{ test === 'ok' ? `Sent to ${to}. Check spam if it does not show up in a minute.` : why }}
      </p>
    </div>
    <p v-if="problem.text && !fields.includes(problem.field)" class="text-[12.5px] text-bad" role="alert">{{ problem.text }}</p>
  </div>
</template>

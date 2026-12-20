<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Field from '../../shell/ui/Field.vue'
import Note from '../../shell/ui/Note.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { setup } from '../../lib/app/setup'
import { toast } from '../../lib/toast'

const sending = ref(false)
if (!setup.from && setup.domain) setup.from = `panel@${setup.domain.split('.').slice(-2).join('.')}`

function test() {
  sending.value = true
  setTimeout(() => {
    sending.value = false
    setup.mailTested = true
    toast({ title: 'Test email sent', body: `To ${setup.admin.email || 'your admin email'}` })
  }, 1300)
}
</script>

<template>
  <div class="grid gap-5">
    <Seg
      v-model="setup.mail"
      size="md"
      :options="[
        { id: 'resend', label: 'Resend' },
        { id: 'smtp', label: 'SMTP' },
        { id: 'skip', label: 'Skip for now' },
      ]"
    />

    <div v-if="setup.mail === 'resend'" class="grid gap-4">
      <Field label="API key" hint="Create one at resend.com with sending access.">
        <Password v-model="setup.resendKey" :tall="false" class="h-9" placeholder="re_…" autocomplete="off" />
      </Field>
      <Field label="Send from"><input v-model="setup.from" class="field h-9" placeholder="panel@example.com" /></Field>
    </div>

    <div v-else-if="setup.mail === 'smtp'" class="grid gap-4">
      <div class="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
        <Field label="Host"><input v-model="setup.smtp.host" class="field h-9" placeholder="smtp.example.com" /></Field>
        <Field label="Port"><input v-model="setup.smtp.port" class="field num h-9 font-mono text-[12.5px]" inputmode="numeric" /></Field>
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        <Field label="Username"><input v-model="setup.smtp.user" class="field h-9" autocomplete="off" /></Field>
        <Field label="Password"><Password v-model="setup.smtp.pass" :tall="false" class="h-9" placeholder="" autocomplete="off" /></Field>
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        <Field label="Encryption">
          <Select
            v-model="setup.smtp.secure"
            class="h-9"
            :options="[
              { value: 'starttls', label: 'STARTTLS', hint: 'Usually port 587' },
              { value: 'tls', label: 'TLS', hint: 'Usually port 465' },
              { value: 'none', label: 'None', hint: 'Not recommended' },
            ]"
          />
        </Field>
        <Field label="Send from"><input v-model="setup.from" class="field h-9" placeholder="panel@example.com" /></Field>
      </div>
    </div>

    <Note v-else tone="warn" title="Some things won't work without email" body="People can't reset their password, and you won't get alerts. You can add it later in Admin." />

    <div v-if="setup.mail !== 'skip'" class="flex flex-wrap items-center gap-3 border-t border-line pt-5">
      <button class="btn btn-quiet" :disabled="sending" @click="test">
        <Spin v-if="sending" :size="13" />
        <Ico v-else name="send" class="text-[14px]" />
        Send test
      </button>
      <span v-if="setup.mailTested" class="flex items-center gap-1.5 text-[12.5px] text-good"><Ico name="check" class="text-[14px]" />Sent. Check your inbox.</span>
      <span v-else class="text-[12.5px] text-ink-3">We send it to {{ setup.admin.email || 'your admin email' }}.</span>
    </div>
  </div>
</template>

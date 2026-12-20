<script setup lang="ts">
import RadioDot from '../../shell/ui/RadioDot.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Note from '../../shell/ui/Note.vue'
import Spin from '../../shell/ui/Spin.vue'
import { setup } from '../../lib/app/setup'

const dns = defineModel<'idle' | 'checking' | 'ok' | 'bad'>('dns', { required: true })
const ip = '203.0.113.24'
let t: ReturnType<typeof setTimeout> | undefined
const valid = computed(() => /^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(setup.domain))

function check() {
  clearTimeout(t)
  if (!valid.value) return (dns.value = 'idle')
  dns.value = 'checking'
  t = setTimeout(() => (dns.value = setup.domain.includes('old') ? 'bad' : 'ok'), 1100)
}
watch(
  () => setup.domain,
  () => {
    clearTimeout(t)
    dns.value = 'idle'
    t = setTimeout(check, 500)
  },
)
if (setup.domain && dns.value === 'idle') check()
if (!setup.certEmail) setup.certEmail = setup.admin.email
onBeforeUnmount(() => clearTimeout(t))

const modes: { id: typeof setup.https; i: IconRole; n: string; d: string }[] = [
  { id: 'auto', i: 'lock', n: 'Automatic', d: "Free certificate from Let's Encrypt, renewed for you." },
  { id: 'proxy', i: 'cloud', n: 'Behind Cloudflare', d: 'Cloudflare handles HTTPS in front of the panel.' },
  { id: 'own', i: 'key', n: 'My own certificate', d: 'Upload a certificate and key after setup.' },
]
</script>

<template>
  <div class="grid gap-6">
    <Field label="Panel address">
      <label class="field field-wrap h-9 pl-0 pr-2">
        <span class="flex h-full items-center border-r border-line px-3 font-mono text-[12px] text-ink-3">https://</span>
        <input v-model.trim="setup.domain" placeholder="panel.example.com" class="h-full" autocomplete="off" spellcheck="false" />
        <Spin v-if="dns === 'checking'" :size="14" class="text-ink-3" />
        <Ico v-else-if="dns === 'ok'" name="check" class="text-[15px] text-good" />
        <Ico v-else-if="dns === 'bad'" name="warning" class="text-[15px] text-warn" />
      </label>
    </Field>

    <div class="-mt-3 overflow-hidden rounded-[var(--r-inner)] text-[12.5px] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div class="flex items-center gap-3 border-b border-line px-3.5 py-2.5">
        <span class="w-[92px] shrink-0 text-ink-3">DNS record</span>
        <span class="min-w-0 flex-1 truncate font-mono text-[12px]">
          <template v-if="dns === 'idle'"><span class="text-ink-3">A</span> {{ setup.domain || 'panel.example.com' }} <span class="text-ink-3">→</span> {{ ip }}</template>
          <template v-else-if="dns === 'checking'"><span class="text-ink-3">Looking up {{ setup.domain }}</span></template>
          <template v-else-if="dns === 'ok'">{{ setup.domain }} <span class="text-ink-3">→</span> {{ ip }}</template>
          <template v-else>{{ setup.domain }} <span class="text-ink-3">→</span> <span class="text-warn">198.51.100.7</span></template>
        </span>
      </div>
      <div class="flex items-center gap-3 px-3.5 py-2.5">
        <span class="w-[92px] shrink-0 text-ink-3">Result</span>
        <span class="flex items-center gap-1.5" :class="dns === 'ok' ? 'text-good' : dns === 'bad' ? 'text-warn' : 'text-ink-3'">
          <span v-if="dns === 'idle'">Add an A record pointing to this server, then type the address above.</span>
          <span v-else-if="dns === 'checking'">Checking, this can take a moment</span>
          <span v-else-if="dns === 'ok'">Points to this server</span>
          <span v-else>Points somewhere else. Update the record, it can take a few minutes.</span>
        </span>
        <button v-if="dns === 'bad'" class="ml-auto shrink-0 font-medium text-ink hover:text-accent" @click="check">Check again</button>
      </div>
    </div>

    <div class="grid gap-2.5">
      <span class="text-[12.5px] font-medium text-ink-2">HTTPS</span>
      <div class="grid gap-2 sm:grid-cols-3">
        <button
          v-for="m in modes"
          :key="m.id"
          class="relative rounded-[var(--r-inner)] p-3.5 text-left transition-[box-shadow,background-color] duration-200"
          :class="setup.https === m.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,var(--color-ground))] shadow-[inset_0_0_0_1.5px_var(--color-accent)]' : 'opt-idle'"
          @click="setup.https = m.id"
        >
          <RadioDot class="absolute right-3 top-3" :on="setup.https === m.id" />
          <Ico :name="m.i" class="text-[17px]" :class="setup.https === m.id ? 'text-accent' : 'text-ink-3'" />
          <span class="mt-3 block text-[13.5px] font-medium">{{ m.n }}</span>
          <span class="mt-0.5 block text-[12px] leading-[17px] text-ink-2">{{ m.d }}</span>
        </button>
      </div>
    </div>

    <div v-if="setup.https === 'auto'" class="grid gap-4">
      <Field label="Email for certificate notices" hint="Let's Encrypt writes here only if renewal fails.">
        <input v-model="setup.certEmail" class="field h-9" placeholder="you@example.com" />
      </Field>
      <Check v-model="setup.redirect" label="Send http visitors to https" />
    </div>
    <Note v-else-if="setup.https === 'proxy'" title="Set SSL to Full (strict) in Cloudflare" body="Turn on the orange cloud for this record. We add a Cloudflare origin certificate for you." />
    <Note v-else title="You can upload these later" body="Until then the panel uses a self-signed certificate and browsers will warn about it." tone="warn" />
  </div>
</template>

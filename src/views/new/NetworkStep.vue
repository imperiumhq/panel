<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import { domains, gameOf, nodes, takenSubs } from '../../lib/app/games'
import { draft, freePort, slug } from '../../lib/app/newserver'
import { live } from '../../lib/api/client'

const sub = defineModel<'idle' | 'checking' | 'ok' | 'taken'>('sub', { required: true })
const g = computed(() => gameOf(draft.game)!)
const node = computed(() => nodes.find((n) => n.id === draft.node)!)
const ip = computed(() => ({ fsn1: '198.51.100.33', hel2: '198.51.100.25', ash1: '198.51.100.20' })[draft.node] ?? '198.51.100.33')
const portState = computed(() => {
  if (!/^\d+$/.test(draft.port) || +draft.port < 1024 || +draft.port > 65535) return 'bad'
  if (node.value.ports.includes(+draft.port)) return 'used'
  return 'ok'
})
const domainOpts = domains.map((d, i) => ({ value: d, label: d, hint: i === 0 ? 'Yours' : 'Free' }))
const join = computed(() => {
  const host = draft.useSub && draft.sub ? `${draft.sub}.${draft.domain}` : ip.value
  return g.value.srv && draft.useSub && draft.sub ? host : `${host}:${draft.port}`
})
const suggestion = computed(() => {
  let n = 2
  while (takenSubs.includes(`${draft.sub}${n}`)) n++
  return `${draft.sub}${n}`
})

let t: ReturnType<typeof setTimeout> | undefined
function check() {
  clearTimeout(t)
  if (!draft.useSub) return (sub.value = 'idle')
  if (!draft.sub) return (sub.value = 'taken')
  sub.value = 'checking'
  t = setTimeout(() => (sub.value = takenSubs.includes(draft.sub) && draft.domain === domains[0] ? 'taken' : 'ok'), 650)
}
watch(() => [draft.sub, draft.domain, draft.useSub], check, { immediate: true })
onBeforeUnmount(() => clearTimeout(t))

function auto() {
  draft.portTouched = false
  draft.port = freePort()
}
function typed(v: string) {
  draft.sub = slug(v)
}
</script>

<template>
  <div v-if="live" class="grid grid-cols-[minmax(0,1fr)] gap-3">
    <div class="flex items-start gap-3 text-[13px] leading-[19px]">
      <Ico name="check" class="mt-0.5 text-[15px] text-good" />
      <p class="text-ink-2">{{ g.port ? `The panel gives it the next free port on ${node.name}. You will see the full address once it is made.` : `Your bot only makes outgoing connections. Nothing is opened on ${node.name}.` }}</p>
    </div>
    <p v-if="g.port" class="text-[12.5px] leading-[18px] text-ink-2">Add a free address or more ports later from the server's Settings, under Network.</p>
  </div>
  <div v-else-if="!g.port" class="grid grid-cols-[minmax(0,1fr)] gap-3">
    <div class="flex items-start gap-3 text-[13px] leading-[19px]">
      <Ico name="check" class="mt-0.5 text-[15px] text-good" />
      <p class="text-ink-2">Your bot only makes outgoing connections to Discord. Nothing is opened on {{ node.name }} and no address is needed.</p>
    </div>
    <p class="text-[12px] leading-[17px] text-ink-3">If it serves a dashboard later, add a port from the server's Settings.</p>
  </div>

  <div v-else class="grid grid-cols-[minmax(0,1fr)] gap-6">
    <div class="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-start">
      <Field label="Port" :ok="portState === 'ok' ? `Free on ${node.name}` : undefined" :error="portState === 'used' ? 'Another server uses this port.' : portState === 'bad' ? 'Use a number from 1024 to 65535.' : undefined">
        <template #aside><button v-if="draft.portTouched" class="text-[12px] text-ink-3 hover:text-ink" @click="auto">Pick for me</button></template>
        <label class="field field-wrap h-9">
          <input :value="draft.port" class="num font-mono text-[12.5px]" inputmode="numeric" maxlength="5" @input="((draft.port = ($event.target as HTMLInputElement).value.replace(/\D/g, '')), (draft.portTouched = true))" />
          <span class="text-[11.5px] text-ink-3">{{ g.proto }}</span>
        </label>
      </Field>
      <p class="text-[12px] leading-[17px] text-ink-3 sm:pt-[30px]">
        <template v-if="g.id === 'rust'">RCON uses {{ +draft.port + 1 }} and the Rust+ app uses {{ +draft.port + 67 }}. We open those too.</template>
        <template v-else-if="g.id === 'valheim'">Valheim also uses the next two ports, {{ +draft.port + 1 }} and {{ +draft.port + 2 }}. We open those too.</template>
        <template v-else>We open this port on {{ node.name }} for you.</template>
      </p>
    </div>

    <div class="grid gap-3 border-t border-line pt-5">
      <div class="flex items-start gap-3">
        <div class="min-w-0 flex-1 text-[13px] leading-[19px]">
          <p class="font-medium">Free address</p>
          <p class="text-[12px] leading-[17px] text-ink-3">{{ g.srv ? 'Players type a name instead of an IP and port.' : 'Players type a name instead of an IP.' }}</p>
        </div>
        <Toggle v-model="draft.useSub" class="mt-0.5" />
      </div>

      <div v-if="draft.useSub" class="grid gap-1.5">
        <div class="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <label class="field field-wrap h-9">
            <input :value="draft.sub" class="font-mono text-[12.5px]" spellcheck="false" autocomplete="off" maxlength="24" @input="typed(($event.target as HTMLInputElement).value)" />
            <span class="grid w-4 place-items-center">
              <Spin v-if="sub === 'checking'" :size="13" class="text-ink-3" />
              <Ico v-else-if="sub === 'ok'" name="check" class="text-[14px] text-good" />
              <Ico v-else-if="sub === 'taken'" name="close" class="text-[14px] text-bad" />
            </span>
          </label>
          <Select v-model="draft.domain" :options="domainOpts" class="h-9 w-[168px] max-sm:w-[132px]" mono :menu-width="220" align="right" />
        </div>
        <p v-if="sub === 'taken' && draft.sub" class="flex flex-wrap items-center gap-x-1.5 text-[12px] leading-[17px] text-bad">
          <Ico name="info" class="text-[13px]" />{{ draft.sub }}.{{ draft.domain }} is taken.
          <button class="text-ink-2 underline decoration-edge underline-offset-2 hover:text-ink" @click="draft.sub = suggestion">Use {{ suggestion }}</button>
        </p>
        <p v-else-if="sub === 'taken'" class="text-[12px] leading-[17px] text-bad">Pick a name for the address.</p>
        <p v-else-if="sub === 'checking'" class="text-[12px] leading-[17px] text-ink-3">Checking…</p>
        <p v-else-if="sub === 'ok'" class="text-[12px] leading-[17px] text-good">Available. We add the DNS record when the server is created.</p>
      </div>
    </div>

    <div class="flex flex-col gap-1 border-t border-line pt-4 text-[12.5px] sm:flex-row sm:items-center sm:gap-3">
      <span class="shrink-0 text-ink-3">Players join with</span>
      <span class="min-w-0 truncate font-mono text-[12.5px] text-ink sm:ml-auto">{{ join }}</span>
    </div>
  </div>
</template>

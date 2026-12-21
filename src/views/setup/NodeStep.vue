<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Select from '../../components/ui/Select.vue'
import Cmd from '../../shell/ui/Cmd.vue'
import Field from '../../shell/ui/Field.vue'
import Note from '../../shell/ui/Note.vue'
import Spin from '../../shell/ui/Spin.vue'
import { commandWarning } from '../../lib/admin/node-connection'
import { adminApi, type ApiNode } from '../../lib/api/admin'
import { attempt, draft, have, ipOk, linked, loadNodes, nodeIp, portsOk, problem, problemAt, target } from './draft'

const p = draft.ports
const cmd = ref('')
const panelOpen = ref(false)
const ends = ref(0)
const now = ref(Date.now())
const making = ref(false)
const n = computed(() => target.value)
const left = computed(() => Math.max(0, Math.round((ends.value - now.value) / 60_000)))
const expired = computed(() => !!cmd.value && now.value >= ends.value)
const count = computed(() => p.to - p.from + 1)
const need = computed(() => ({ memory: !!n.value && !n.value.memoryMiB, disk: !!n.value && !n.value.diskMiB }))
const gb = (mib: number) => `${Math.round(mib / 1024)} GB`

const facts = (x: ApiNode) => [x.memoryMiB ? `${gb(x.memoryMiB)} memory` : '', x.diskMiB ? `${gb(x.diskMiB)} disk` : '', x.cpuThreads ? `${x.cpuThreads} threads` : ''].filter(Boolean).join(', ')
const word = (x: ApiNode) => (x.status === 'online' ? 'Online' : x.status === 'maintenance' ? 'In maintenance' : 'Offline')

watch(
  () => n.value?.id,
  () => {
    if (n.value && !p.ip) p.ip = nodeIp(n.value)
  },
  { immediate: true },
)

async function make() {
  if (making.value) return
  making.value = true
  const r = await attempt(() => adminApi.enrolToken())
  making.value = false
  if (!r) return
  cmd.value = r.command
  panelOpen.value = !!r.panelOpen
  ends.value = new Date(r.expiresAt).getTime()
}

let poll: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  poll = setInterval(() => {
    now.value = Date.now()
    if (document.visibilityState === 'visible') loadNodes().catch(() => {})
  }, 4000)
})
onBeforeUnmount(() => clearInterval(poll))
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <template v-if="!linked.length">
      <div v-if="!cmd" class="grid justify-items-start gap-3">
        <p class="text-[13.5px] leading-[20px] text-ink">Run one command on the Linux machine that will host the servers. It can be this one or another.</p>
        <button type="button" class="btn btn-quiet h-9" :disabled="making" @click="make"><Spin v-if="making" /><Ico v-else name="key" class="text-[14px]" />Make the command</button>
      </div>
      <div v-else class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
        <Cmd :text="cmd" />
        <Note v-if="panelOpen" tone="warn" :title="commandWarning.title" :body="commandWarning.body" />
        <div class="flex items-start gap-2.5 text-[13px] leading-[19px] text-ink" role="status">
          <template v-if="expired"><Ico name="warning" class="mt-0.5 text-[14px] text-warn" /><span>This command has expired. <button type="button" class="font-medium underline underline-offset-2" @click="make">Make a new one</button></span></template>
          <template v-else><Spin :size="14" class="mt-0.5 text-accent" /><span>Waiting for the machine to connect. The command works once, for another {{ left }} {{ left === 1 ? 'minute' : 'minutes' }}.</span></template>
        </div>
      </div>
    </template>

    <template v-else>
      <ul class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <li v-for="x in linked" :key="x.id" class="flex items-center gap-3 px-4 py-3">
          <Ico name="server" class="text-[17px] text-ink-2" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[13.5px] font-medium">{{ x.name }}</span>
            <span class="block text-[12.5px] leading-[18px] text-ink-2">{{ facts(x) || x.fqdn }}</span>
          </span>
          <span class="flex shrink-0 items-center gap-2 text-[12.5px]"><span class="size-1.5 rounded-full" :class="x.status === 'online' ? 'bg-good' : x.status === 'maintenance' ? 'bg-warn' : 'bg-bad'" />{{ word(x) }}</span>
        </li>
      </ul>

      <div v-if="need.memory || need.disk" class="grid gap-4 sm:grid-cols-2">
        <Field v-if="need.memory" label="Memory for servers" :error="problemAt('memoryMiB')"><label class="field field-wrap h-9"><input v-model.number="p.memory" type="number" min="1" class="num" aria-label="Memory in GB" /><span class="text-[12.5px] text-ink-2">GB</span></label></Field>
        <Field v-if="need.disk" label="Disk for servers" :error="problemAt('diskMiB')"><label class="field field-wrap h-9"><input v-model.number="p.disk" type="number" min="1" class="num" aria-label="Disk in GB" /><span class="text-[12.5px] text-ink-2">GB</span></label></Field>
      </div>

      <Field v-if="n && !n.location && have.locations.length > 1" label="Location"><Select v-model="p.location" class="h-9" :options="have.locations.map((l) => ({ value: l.id, label: l.name }))" /></Field>

      <p v-if="n && n.allocations.total" class="flex items-start gap-2 text-[13px] leading-[19px]"><Ico name="check" class="mt-0.5 text-[14px] text-good" />{{ n.allocations.total }} {{ n.allocations.total === 1 ? 'port is' : 'ports are' }} ready for game servers on {{ n.name }}.</p>
      <template v-else-if="n">
        <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Field label="IP address" :error="p.ip && !ipOk ? 'Use an IP address like 203.0.113.10.' : problemAt('ip')">
            <input v-model="p.ip" class="field h-9 font-mono text-[12.5px]" placeholder="203.0.113.10" aria-label="IP address the ports listen on" spellcheck="false" />
          </Field>
          <Field label="Ports for game servers" :error="!portsOk ? 'Pick up to 2000 ports from 1024 to 65535.' : problemAt('ports')">
            <div class="flex items-center gap-2">
              <input v-model.number="p.from" type="number" min="1024" max="65535" class="field num h-9 w-24 font-mono text-[12.5px]" aria-label="First port" />
              <span class="text-[13px]">to</span>
              <input v-model.number="p.to" type="number" min="1024" max="65535" class="field num h-9 w-24 font-mono text-[12.5px]" aria-label="Last port" />
            </div>
          </Field>
        </div>
        <p class="text-[12.5px] leading-[18px] text-ink-2">Every server uses at least one port{{ portsOk ? `, so ${count} is room for up to ${count} servers` : '' }}. The address has to exist on the machine itself. If it has a firewall, open these ports there for TCP and UDP.</p>
      </template>
    </template>
    <p v-if="problem.text && !['ip', 'ports', 'memoryMiB', 'diskMiB'].includes(problem.field)" class="text-[12.5px] text-bad" role="alert">{{ problem.text }}</p>
  </div>
</template>

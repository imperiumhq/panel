<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Field from '../../../shell/ui/Field.vue'
import Note from '../../../shell/ui/Note.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { locations, nodes, type AdminNode } from '../../../lib/admin/data'
import { commandWarning } from '../../../lib/admin/node-connection'
import { size } from '../../../lib/admin/server-form'
import { addPorts, createNode, enrolToken, errorFor, locationIdOf, refreshNode, updateNode, type ApiNode } from '../../../lib/api/admin'

const name = ref('')
const location = ref(locations[0]?.id ?? '')
const fqdn = ref('')
const made = ref<AdminNode | null>(null)
const liveCmd = ref('')
const panelOpen = ref(false)
const making = ref(false)
const ipAddr = ref('')
const memGb = ref<number | ''>('')
const diskGb = ref<number | ''>('')
const ipOk = computed(() => /^(\d{1,3}\.){3}\d{1,3}$|:/.test(ipAddr.value.trim()))
let poll: ReturnType<typeof setInterval> | undefined
let gone = false
const open = ref(true)
const from = ref(25565)
const to = ref(25600)

const phase = ref<'wait' | 'ok'>('wait')
const left = ref(60 * 60)
const token = ref('')
let tick: ReturnType<typeof setInterval> | undefined

const cmd = computed(() => liveCmd.value)
const clock = computed(() => `${Math.floor(left.value / 60)}:${String(left.value % 60).padStart(2, '0')}`)
const fqdnOk = computed(() => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(fqdn.value.trim()))
const portsOk = computed(() => from.value >= 1024 && to.value <= 65535 && to.value >= from.value)
const ready = computed(() => !!made.value && portsOk.value && ipOk.value && Number(memGb.value) > 0 && Number(diskGb.value) > 0)

const found = ref<ApiNode['reported']>(null)
function prefill(d: ApiNode) {
  found.value = { memoryMiB: d.host?.memory?.totalMiB ?? d.reported?.memoryMiB ?? null, diskMiB: d.host?.disk?.totalMiB ?? d.reported?.diskMiB ?? null, cpuThreads: d.host?.cpu?.threads ?? d.reported?.cpuThreads ?? null }
  const { memoryMiB, diskMiB } = found.value
  if (memGb.value === '' && memoryMiB) memGb.value = Math.max(1, Math.floor(memoryMiB / 1024))
  if (diskGb.value === '' && diskMiB) diskGb.value = Math.max(1, Math.floor(diskMiB / 1024))
}

const specs = computed(() => {
  const n = made.value
  if (!n) return []
  const r = found.value
  return [
    { k: 'Processor', v: r?.cpuThreads || n.cores ? `${r?.cpuThreads || n.cores} threads` : 'Not known', s: n.cpuModel },
    { k: 'Memory', v: r?.memoryMiB ? size(r.memoryMiB) : 'Not known', s: '' },
    { k: 'Disk', v: r?.diskMiB ? size(r.diskMiB) : 'Not known', s: '' },
    { k: 'Daemon', v: n.daemon || 'Not known', s: n.os },
  ]
})
async function token1(id: string) {
  const r = await enrolToken(id)
  if (!r) return false
  token.value = r.token
  liveCmd.value = r.command
  panelOpen.value = !!r.panelOpen
  left.value = Math.max(0, Math.round((new Date(r.expiresAt).getTime() - Date.now()) / 1000))
  return true
}

async function makeNode() {
  if (making.value || !name.value.trim() || !fqdnOk.value) return
  making.value = true
  const n = made.value ?? (await createNode({ name: name.value.trim(), fqdn: fqdn.value.trim().toLowerCase(), locationId: locationIdOf(location.value), memoryMiB: 0, diskMiB: 0, public: false }))
  if (n) {
    made.value = n
    if (await token1(n.id)) {
      clearInterval(poll)
      if (gone) return
      poll = setInterval(async () => {
        if (document.visibilityState !== 'visible') return
        const d = await refreshNode(n.id)
        if (d?.linked) {
          phase.value = 'ok'
          prefill(d)
          made.value = nodes.find((x) => x.id === n.id) ?? n
          clearInterval(poll)
        }
      }, 4000)
    }
  }
  making.value = false
}

async function fresh() {
  if (made.value && (await token1(made.value.id))) toast({ title: 'New token made', body: 'The old command stops working now.', tone: 'info' })
}

async function add() {
  if (!ready.value) return
  const n = made.value!
  making.value = true
  const ports = await addPorts(n, ipAddr.value.trim(), [{ from: from.value, to: to.value }], '')
  const ok = ports && (await updateNode(n, { public: open.value, memoryMiB: Math.round(Number(memGb.value) * 1024), diskMiB: Math.round(Number(diskGb.value) * 1024) }))
  making.value = false
  if (!ok) return
  toast({ title: `${n.name} is set up`, body: phase.value === 'ok' ? (open.value ? 'New servers can be placed on it now.' : 'It is hidden until you open it for new servers.') : 'Servers can be placed once the daemon connects.' })
  go(`admin/nodes/${n.id}`)
}

onMounted(() => {
  tick = setInterval(() => left.value > 0 && left.value--, 1000)
})
onBeforeUnmount(() => {
  gone = true
  clearInterval(tick)
  clearInterval(poll)
})
</script>

<template>
  <div class="mx-auto max-w-[760px]">
    <PageHead title="Add a node" body="Run one command on a fresh Linux machine. It installs Docker and the daemon, then shows up here on its own." :back="{ n: 'Nodes', to: 'admin/nodes' }" />

    <ol class="steps grid grid-cols-[minmax(0,1fr)] gap-4">
      <li class="sheet">
        <header class="flex items-center gap-3 px-5 pt-[18px]">
          <span class="step">1</span>
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Name it</h2>
        </header>
        <div class="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2">
          <Field label="Name" :error="errorFor('name')"><input v-model="name" class="field h-9" :disabled="!!made" /></Field>
          <Field label="Location">
            <Select v-model="location" class="h-9" :options="[{ value: '', label: 'No location' }, ...locations.map((l) => ({ value: l.id, label: l.name, hint: [l.country, l.note].filter(Boolean).join(', ') || undefined }))]" />
          </Field>
          <Field class="sm:col-span-2" label="Address" :error="fqdn && !fqdnOk ? 'Use a domain name that points at the machine.' : errorFor('fqdn')" hint="A domain name that points at the machine. People use it for SFTP and game addresses. It needs no certificate: consoles and files go through the panel.">
            <input v-model="fqdn" class="field h-9 font-mono text-[12.5px]" spellcheck="false" :disabled="!!made" />
          </Field>
        </div>
      </li>

      <li class="sheet">
        <header class="flex items-center gap-3 px-5 pt-[18px]">
          <span class="step">2</span>
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Run this on the machine</h2>
          <span v-if="made" class="num ml-auto font-mono text-[11.5px]" :class="left < 120 ? 'text-warn' : 'text-ink-3'">{{ left ? `Expires in ${clock}` : 'Expired' }}</span>
        </header>
        <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5 px-5 pb-5 pt-4">
          <div v-if="!made" class="flex flex-wrap items-center gap-3">
            <button class="btn btn-primary" :disabled="making || !name.trim() || !fqdnOk" @click="makeNode"><Spin v-if="making" /><Ico v-else name="key" class="text-[14px]" />Make the install command</button>
            <span class="text-[12.5px] text-ink-2">Adds the node to the panel and makes a one-time token.</span>
          </div>
          <Cmd v-else :text="cmd" />
          <Note v-if="made && panelOpen" tone="warn" :title="commandWarning.title" :body="commandWarning.body" />
          <div v-if="made" class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-2">
            <span>Ubuntu, Debian, Rocky, Alma and Fedora. Needs root and an IP the panel can reach.</span>
            <button class="ml-auto font-medium text-ink-2 hover:text-ink" @click="fresh">Make a new token</button>
          </div>
        </div>

        <div v-if="made" class="border-t border-line">
          <Transition name="swap" mode="out-in">
            <div v-if="phase !== 'ok'" key="wait" class="flex items-center gap-3.5 px-5 py-4">
              <span class="relative grid size-4 shrink-0 place-items-center">
                <span class="breathe absolute size-4 rounded-full bg-accent/25" />
                <span class="relative size-1.5 rounded-full bg-accent" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[13.5px] font-medium">Waiting for the machine to connect</span>
                <span class="block text-[12.5px] text-ink-2">This updates by itself. Usually under a minute after you run the command.</span>
              </span>
            </div>
            <div v-else key="ok">
              <div class="flex items-center gap-2.5 px-5 py-3.5">
                <span class="grid size-[18px] place-items-center rounded-full bg-good text-white"><Ico name="check" class="text-[11px]" /></span>
                <span class="text-[13.5px] font-medium">Connected</span>
                <span class="ml-auto font-mono text-[11.5px] text-ink-3">{{ made?.fqdn }}</span>
              </div>
              <dl class="grid grid-cols-2 border-t border-line sm:grid-cols-4">
                <div v-for="(s, i) in specs" :key="s.k" class="spec border-line px-5 py-3" :class="[i % 2 === 0 && 'border-r', i < 2 && 'max-sm:border-b', i === 1 && 'sm:border-r', i === 2 && 'sm:border-r']" :style="{ '--i': i }">
                  <dt class="text-[12px] text-ink-2">{{ s.k }}</dt>
                  <dd class="mt-0.5 truncate text-[13px] font-medium">{{ s.v }}</dd>
                  <dd class="truncate text-[11.5px] text-ink-2">{{ s.s }}</dd>
                </div>
              </dl>
            </div>
          </Transition>
        </div>
      </li>

      <li class="sheet transition-opacity duration-300" :class="!made && 'pointer-events-none opacity-50'">
        <header class="flex items-center gap-3 px-5 pt-[18px]">
          <span class="step">3</span>
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Ports and room</h2>
        </header>
        <div class="grid gap-4 px-5 pb-5 pt-4">
          <Field label="Ports for servers" :error="!portsOk ? 'Pick a range between 1024 and 65535.' : ''" :hint="portsOk ? `${to - from + 1} ports. You can add more ranges later.` : ''">
            <div class="flex items-center gap-2">
              <input v-model.number="from" type="number" class="field num h-9 w-28 font-mono" />
              <span class="text-ink-3">to</span>
              <input v-model.number="to" type="number" class="field num h-9 w-28 font-mono" />
            </div>
          </Field>
          <div class="grid gap-4 sm:grid-cols-3">
            <Field label="IP the ports listen on" :error="ipAddr && !ipOk ? 'Use an IP address like 203.0.113.10.' : errorFor('ip')"><input v-model="ipAddr" class="field h-9 font-mono text-[12.5px]" placeholder="203.0.113.10" spellcheck="false" /></Field>
            <Field label="Memory for servers" :hint="phase === 'ok' ? '' : 'Filled in when it connects'"><label class="field field-wrap h-9"><input v-model.number="memGb" type="number" min="1" class="num" /><span class="text-[12px] text-ink-2">GB</span></label></Field>
            <Field label="Disk for servers" :hint="phase === 'ok' ? '' : 'Filled in when it connects'"><label class="field field-wrap h-9"><input v-model.number="diskGb" type="number" min="1" class="num" /><span class="text-[12px] text-ink-2">GB</span></label></Field>
          </div>
          <label class="flex cursor-pointer items-center gap-4 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)]">
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium">Take new servers straight away</span>
              <span class="block text-[12px] text-ink-2">Off keeps it hidden until you are ready</span>
            </span>
            <Toggle v-model="open" aria-label="Take new servers straight away" />
          </label>
        </div>
        <footer class="foot flex items-center gap-2 px-5 py-3">
          <button class="btn btn-quiet" @click="go('admin/nodes')">Cancel</button>
          <button class="btn btn-primary ml-auto" :disabled="!ready || making" @click="add"><Ico name="check" class="text-[14px]" />Finish</button>
        </footer>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.step {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  color: var(--color-ink-2);
  box-shadow: inset 0 0 0 1px var(--color-edge);
  font-variant-numeric: tabular-nums;
}
.breathe {
  animation: breathe 1.8s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}
@keyframes breathe {
  50% {
    transform: scale(1.7);
    opacity: 0;
  }
}
.spec {
  animation: spec 0.5s var(--ease-out-soft) calc(var(--i) * 70ms + 120ms) both;
}
@keyframes spec {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.24s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.swap-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.swap-leave-to {
  opacity: 0;
}
</style>

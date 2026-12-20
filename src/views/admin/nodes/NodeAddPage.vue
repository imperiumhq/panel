<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { latestDaemon, locations, nodes, settings, storages, type AdminNode } from '../../../lib/admin/data'
import { live } from '../../../lib/api/client'
import { addPorts, createNode, enrolToken, errorFor, locationIdOf, refreshNode, updateNode } from '../../../lib/api/admin'

const name = ref(live ? '' : 'Falkenstein 3')
const location = ref(live ? (locations[0]?.id ?? '') : 'eu-central')
const fqdn = ref(live ? '' : 'fsn3.nodes.example.net')
const made = ref<AdminNode | null>(null)
const liveCmd = ref('')
const making = ref(false)
const ipAddr = ref('')
const memGb = ref(16)
const diskGb = ref(200)
const ipOk = computed(() => /^(\d{1,3}\.){3}\d{1,3}$|:/.test(ipAddr.value.trim()))
let poll: ReturnType<typeof setInterval> | undefined
const open = ref(true)
const storage = ref('b2')
const from = ref(25565)
const to = ref(25640)

const phase = ref<'wait' | 'shake' | 'ok'>('wait')
const left = ref(15 * 60)
const token = ref(live ? '' : mint())
const timers: ReturnType<typeof setTimeout>[] = []
let tick: ReturnType<typeof setInterval> | undefined

function mint() {
  return 'imp_nd_' + Array.from({ length: 18 }, () => 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 55)]).join('')
}

const host = computed(() => settings.url.replace(/^https?:\/\//, ''))
const cmd = computed(() => liveCmd.value || `curl -fsSL https://${host.value}/install/node | sudo sh -s -- --token ${token.value}`)
const clock = computed(() => `${Math.floor(left.value / 60)}:${String(left.value % 60).padStart(2, '0')}`)
const fqdnOk = computed(() => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(fqdn.value.trim()))
const portsOk = computed(() => from.value >= 1024 && to.value <= 65535 && to.value >= from.value)
const ready = computed(() => (live ? !!made.value && portsOk.value && ipOk.value && memGb.value > 0 && diskGb.value > 0 : phase.value === 'ok' && name.value.trim() && fqdnOk.value && portsOk.value))

const liveSpecs = computed(() => {
  const n = made.value
  if (!n) return []
  return [
    { k: 'CPU', v: n.cpuModel || '–', s: n.cores ? `${n.cores} threads` : '' },
    { k: 'Memory', v: n.memory ? `${n.memory} GB` : '–', s: 'Set below' },
    { k: 'Disk', v: n.disk ? `${n.disk} GB` : '–', s: 'Set below' },
    { k: 'System', v: n.os || '–', s: n.daemon ? `daemon ${n.daemon}` : '' },
  ]
})
const specs0 = [
  { k: 'CPU', v: 'AMD Ryzen 9 7950X3D', s: '16 cores, 32 threads' },
  { k: 'Memory', v: '128 GB', s: 'DDR5 ECC, 124 GB free' },
  { k: 'Disk', v: '2 × 1.92 TB NVMe', s: 'RAID 1, 1.8 TB free' },
  { k: 'System', v: 'Debian 12', s: `Kernel 6.1, daemon ${latestDaemon}` },
]

const specs = computed(() => (live ? liveSpecs.value : specs0))

async function token1(id: string) {
  const r = await enrolToken(id)
  if (!r) return false
  token.value = r.token
  liveCmd.value = r.command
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
      poll = setInterval(async () => {
        const d = await refreshNode(n.id)
        if (d?.linked) {
          phase.value = 'ok'
          made.value = nodes.find((x) => x.id === n.id) ?? n
          clearInterval(poll)
        }
      }, 4000)
    }
  }
  making.value = false
}

function wait() {
  if (live) return
  timers.forEach(clearTimeout)
  phase.value = 'wait'
  timers.push(setTimeout(() => (phase.value = 'shake'), 6000))
  timers.push(setTimeout(() => (phase.value = 'ok'), 7600))
}

async function fresh() {
  if (live) {
    if (made.value && (await token1(made.value.id))) toast({ title: 'New token made', body: 'The old command stops working now.', tone: 'info' })
    return
  }
  token.value = mint()
  left.value = 15 * 60
  toast({ title: 'New token made', body: 'The old command stops working now.', tone: 'info' })
}

async function add() {
  if (!ready.value) return
  if (live) {
    const n = made.value!
    making.value = true
    const ports = await addPorts(n, ipAddr.value.trim(), [{ from: from.value, to: to.value }], '')
    const ok = ports && (await updateNode(n, { public: open.value, memoryMiB: Math.round(memGb.value * 1024), diskMiB: Math.round(diskGb.value * 1024) }))
    making.value = false
    if (!ok) return
    toast({ title: `${n.name} is set up`, body: phase.value === 'ok' ? (open.value ? 'New servers can be placed on it now.' : 'It is hidden until you open it for new servers.') : 'Servers can be placed once the daemon connects.' })
    return go(`admin/nodes/${n.id}`)
  }
  const id = fqdn.value.split('.')[0].toLowerCase().replace(/[^a-z0-9]/g, '') || `node${nodes.length + 1}`
  nodes.push({
    id, name: name.value.trim(), location: location.value, fqdn: fqdn.value.trim(), ip: '198.51.100.34', status: 'online', daemon: latestDaemon, heartbeat: 1,
    cpuModel: specs0[0].v, cores: 16, memory: 128, disk: 1800, os: 'Debian 12', kernel: '6.1.0-28', uptime: 0,
    cpu: Array.from({ length: 40 }, () => 2 + Math.round(Math.random() * 3)), mem: 2.1, diskUsed: 14, netIn: Array.from({ length: 40 }, () => 1), netOut: Array.from({ length: 40 }, () => 1),
    ports: [{ id: Date.now(), ip: '198.51.100.34', from: from.value, to: to.value, alias: '', used: 0 }],
    overMem: 0, overDisk: 0, upload: 512, daemonPort: 8080, sftpPort: 2022, proxied: false, public: open.value, storage: storage.value,
  })
  toast({ title: `${name.value} is ready`, body: open.value ? 'New servers can be placed on it now.' : 'It is hidden until you open it for new servers.' })
  go(`admin/nodes/${id}`)
}

watch(name, (n) => {
  if (live) return
  const slug = n.toLowerCase().replace(/[^a-z0-9]+/g, '').replace(/^falkenstein/, 'fsn').replace(/^helsinki/, 'hel').replace(/^ashburn/, 'ash')
  if (slug) fqdn.value = `${slug}.nodes.example.net`
})

onMounted(() => {
  wait()
  tick = setInterval(() => left.value > 0 && left.value--, 1000)
})
onBeforeUnmount(() => {
  timers.forEach(clearTimeout)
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
            <Select v-model="location" class="h-9" :options="locations.map((l) => ({ value: l.id, label: l.name, hint: `${l.country} · ${l.note}` }))" />
          </Field>
          <Field class="sm:col-span-2" label="Address" :error="fqdn && !fqdnOk ? 'Use a domain name that points at the machine.' : errorFor('fqdn')" hint="A domain name that points at the machine. HTTPS is set up for it automatically.">
            <input v-model="fqdn" class="field h-9 font-mono text-[12.5px]" spellcheck="false" :disabled="!!made" />
          </Field>
        </div>
      </li>

      <li class="sheet">
        <header class="flex items-center gap-3 px-5 pt-[18px]">
          <span class="step">2</span>
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Run this on the machine</h2>
          <span v-if="!live || made" class="num ml-auto font-mono text-[11.5px]" :class="left < 120 ? 'text-warn' : 'text-ink-3'">{{ left ? `Expires in ${clock}` : 'Expired' }}</span>
        </header>
        <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5 px-5 pb-5 pt-4">
          <div v-if="live && !made" class="flex flex-wrap items-center gap-3">
            <button class="btn btn-primary" :disabled="making || !name.trim() || !fqdnOk" @click="makeNode"><Spin v-if="making" /><Ico v-else name="key" class="text-[14px]" />Make the install command</button>
            <span class="text-[12.5px] text-ink-2">Adds the node to the panel and makes a one-time token.</span>
          </div>
          <Cmd v-else :text="cmd" />
          <div v-if="!live || made" class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-3">
            <span>Debian, Ubuntu, Rocky and Alma. Needs root and a public IP.</span>
            <button class="ml-auto font-medium text-ink-2 hover:text-ink" @click="fresh">Make a new token</button>
          </div>
        </div>

        <div v-if="!live || made" class="border-t border-line">
          <Transition name="swap" mode="out-in">
            <div v-if="phase !== 'ok'" key="wait" class="flex items-center gap-3.5 px-5 py-4">
              <span class="relative grid size-4 shrink-0 place-items-center">
                <span v-if="phase === 'wait'" class="breathe absolute size-4 rounded-full bg-accent/25" />
                <span v-if="phase === 'wait'" class="relative size-1.5 rounded-full bg-accent" />
                <Spin v-else :size="15" class="text-accent" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[13.5px] font-medium">{{ phase === 'wait' ? 'Waiting for the machine to connect' : 'Found it, checking the hardware' }}</span>
                <span class="block text-[12.5px] text-ink-3">{{ phase === 'wait' ? 'This updates by itself. Usually under a minute after you run the command.' : 'Reading CPU, memory and disks, and testing the ports.' }}</span>
              </span>
            </div>
            <div v-else key="ok">
              <div class="flex items-center gap-2.5 px-5 py-3.5">
                <span class="grid size-[18px] place-items-center rounded-full bg-good text-white"><Ico name="check" class="text-[11px]" /></span>
                <span class="text-[13.5px] font-medium">Connected</span>
                <span class="ml-auto font-mono text-[11.5px] text-ink-3">{{ live ? made?.fqdn : '198.51.100.34' }}</span>
              </div>
              <dl class="grid grid-cols-2 border-t border-line sm:grid-cols-4">
                <div v-for="(s, i) in specs" :key="s.k" class="spec border-line px-5 py-3" :class="[i % 2 === 0 && 'border-r', i < 2 && 'max-sm:border-b', i === 1 && 'sm:border-r', i === 2 && 'sm:border-r']" :style="{ '--i': i }">
                  <dt class="text-[12px] text-ink-3">{{ s.k }}</dt>
                  <dd class="mt-0.5 truncate text-[13px] font-medium">{{ s.v }}</dd>
                  <dd class="truncate text-[11.5px] text-ink-3">{{ s.s }}</dd>
                </div>
              </dl>
            </div>
          </Transition>
        </div>
      </li>

      <li class="sheet transition-opacity duration-300" :class="(live ? !made : phase !== 'ok') && 'pointer-events-none opacity-50'">
        <header class="flex items-center gap-3 px-5 pt-[18px]">
          <span class="step">3</span>
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Ports and backups</h2>
        </header>
        <div class="grid gap-4 px-5 pb-5 pt-4">
          <Field label="Ports for servers" :error="!portsOk ? 'Pick a range between 1024 and 65535.' : ''" :hint="portsOk ? `${to - from + 1} ports. You can add more ranges later.` : ''">
            <div class="flex items-center gap-2">
              <input v-model.number="from" type="number" class="field num h-9 w-28 font-mono" />
              <span class="text-ink-3">to</span>
              <input v-model.number="to" type="number" class="field num h-9 w-28 font-mono" />
              <span v-if="!live" class="ml-2 text-[12px] text-ink-3 max-sm:hidden">Suggested from the open ports it found</span>
            </div>
          </Field>
          <div v-if="live" class="grid gap-4 sm:grid-cols-3">
            <Field label="IP the ports listen on" :error="ipAddr && !ipOk ? 'Use an IP address like 203.0.113.10.' : errorFor('ip')"><input v-model="ipAddr" class="field h-9 font-mono text-[12.5px]" placeholder="203.0.113.10" spellcheck="false" /></Field>
            <Field label="Memory for servers"><label class="field field-wrap h-9"><input v-model.number="memGb" type="number" min="1" class="num" /><span class="text-[12px] text-ink-2">GB</span></label></Field>
            <Field label="Disk for servers"><label class="field field-wrap h-9"><input v-model.number="diskGb" type="number" min="1" class="num" /><span class="text-[12px] text-ink-2">GB</span></label></Field>
          </div>
          <Field v-if="!live" label="Backups go to">
            <Select v-model="storage" class="h-9" :options="storages.map((s) => ({ value: s.id, label: s.name, hint: s.kind === 'local' ? 'The node’s own disk' : s.bucket }))" />
          </Field>
          <label class="flex cursor-pointer items-center gap-4 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)]">
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium">Take new servers straight away</span>
              <span class="block text-[12px] text-ink-3">Off keeps it hidden until you are ready</span>
            </span>
            <Toggle v-model="open" />
          </label>
        </div>
        <footer class="foot flex items-center gap-2 px-5 py-3">
          <button class="btn btn-quiet" @click="go('admin/nodes')">Cancel</button>
          <button class="btn btn-primary ml-auto" :disabled="!ready || making" @click="add"><Ico name="check" class="text-[14px]" />{{ live ? 'Finish' : 'Add node' }}</button>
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

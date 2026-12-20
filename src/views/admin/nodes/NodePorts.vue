<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Meter from '../../../shell/ui/Meter.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { serversOn, type AdminNode, type PortRange } from '../../../lib/admin/data'
import { live } from '../../../lib/api/client'
import { addPorts, errorFor, removeRange } from '../../../lib/api/admin'

const props = defineProps<{ node: AdminNode }>()
const n = computed(() => props.node)

const adding = ref(false)
const ip = ref(n.value.ip)
const text = ref('')
const alias = ref('')
const open = ref<number[]>([])
const field = ref<HTMLInputElement>()

const parsed = computed(() => {
  const out: { from: number; to: number }[] = []
  const bad: string[] = []
  for (const part of text.value.split(/[\s,]+/).filter(Boolean)) {
    const m = part.match(/^(\d{2,5})(?:\s*[-–]\s*(\d{2,5}))?$/)
    if (!m) {
      bad.push(part)
      continue
    }
    const a = +m[1]
    const b = m[2] ? +m[2] : a
    if (a < 1024 || b > 65535 || b < a) bad.push(part)
    else out.push({ from: a, to: b })
  }
  return { out, bad }
})

const clashes = computed(() =>
  parsed.value.out.filter((r) => n.value.ports.some((p) => p.ip === ip.value && r.from <= p.to && r.to >= p.from)),
)
const total = computed(() => parsed.value.out.reduce((a, r) => a + r.to - r.from + 1, 0))
const ipOk = computed(() => !live || /^(\d{1,3}\.){3}\d{1,3}$|:/.test(ip.value.trim()))
const canAdd = computed(() => parsed.value.out.length > 0 && !parsed.value.bad.length && !clashes.value.length && ipOk.value)
const saving = ref(false)

function start() {
  adding.value = true
  text.value = ''
  alias.value = ''
  nextTick(() => field.value?.focus())
}

async function add() {
  if (!canAdd.value) return
  if (live) {
    if (saving.value) return
    saving.value = true
    const r = await addPorts(n.value, ip.value.trim(), parsed.value.out, alias.value.trim())
    saving.value = false
    if (!r) return
    adding.value = false
    return toast({ title: `Added ${r.added} ${r.added === 1 ? 'port' : 'ports'}`, body: r.skipped ? `${r.skipped} were already there.` : `On ${ip.value.trim()}` })
  }
  const made = parsed.value.out.map((r, i) => ({ id: Date.now() + i, ip: ip.value, from: r.from, to: r.to, alias: alias.value.trim(), used: 0 }))
  n.value.ports.push(...made)
  adding.value = false
  toast({ title: `Added ${total.value} ${total.value === 1 ? 'port' : 'ports'}`, body: `${made.length} ${made.length === 1 ? 'range' : 'ranges'} on ${ip.value}`, action: { label: 'Undo', run: () => made.forEach((m) => n.value.ports.splice(n.value.ports.indexOf(m), 1)) } })
}

function rename(r: PortRange, e: Event) {
  const v = (e.target as HTMLInputElement).value.trim()
  if (v === r.alias) return
  const before = r.alias
  r.alias = v
  toast({ title: v ? 'Alias saved' : 'Alias removed', body: v ? `Players see ${v} instead of the IP.` : undefined, action: { label: 'Undo', run: () => (r.alias = before) } })
}

function copyRange(r: PortRange) {
  const t = `${r.ip}:${r.from}-${r.to}`
  navigator.clipboard?.writeText(t).catch(() => {})
  toast({ title: 'Copied', body: t })
}

async function remove(r: PortRange) {
  if (live) {
    if (await removeRange(n.value, r)) toast({ title: `Removed ${r.from === r.to ? r.from : `${r.from}–${r.to}`}`, tone: 'info' })
    return
  }
  const i = n.value.ports.indexOf(r)
  n.value.ports.splice(i, 1)
  toast({ title: `Removed ${r.from}–${r.to}`, tone: 'info', action: { label: 'Undo', run: () => n.value.ports.splice(i, 0, r) } })
}

const inRange = (r: PortRange) => serversOn(n.value.id).flatMap((s) => s.ports.filter((p) => p >= r.from && p <= r.to).map((p) => ({ p, s }))).sort((a, b) => a.p - b.p)
const toggle = (id: number) => (open.value = open.value.includes(id) ? open.value.filter((x) => x !== id) : [...open.value, id])
</script>

<template>
  <Panel flush>
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Port ranges</h2>
      <span class="num text-[12.5px] text-ink-3">{{ n.ports.reduce((a, r) => a + r.used, 0) }} of {{ n.ports.reduce((a, r) => a + r.to - r.from + 1, 0) }} in use</span>
    </template>
    <template #actions>
      <button class="btn btn-primary" :disabled="adding" @click="start"><Ico name="plus" class="text-[15px]" />Add ports</button>
    </template>

    <Transition name="row">
      <form v-if="adding" class="grid gap-3 border-b border-line px-4 py-4" @submit.prevent="add">
        <div class="grid gap-2 sm:grid-cols-[180px_minmax(0,1fr)_200px]">
          <input v-if="live" v-model="ip" class="field h-9 font-mono" placeholder="203.0.113.10" spellcheck="false" />
          <Select v-else v-model="ip" class="h-9" mono :options="[{ value: n.ip, label: n.ip, hint: 'Public' }, { value: '0.0.0.0', label: '0.0.0.0', hint: 'Every interface' }, { value: '10.0.4.12', label: '10.0.4.12', hint: 'Private network' }]" />
          <input ref="field" v-model="text" class="field h-9 font-mono" placeholder="25601-25620, 27015" spellcheck="false" @keydown.esc="adding = false" />
          <input v-model="alias" class="field h-9" placeholder="Alias, optional" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="num text-[12px]" :class="parsed.bad.length || clashes.length || !ipOk || errorFor('ip', 'ports') ? 'text-bad' : 'text-ink-3'">
            <template v-if="errorFor('ip', 'ports')">{{ errorFor('ip', 'ports') }}</template>
            <template v-else-if="!ipOk">Use the IP address the ports listen on.</template>
            <template v-else-if="parsed.bad.length">Can’t read {{ parsed.bad.join(', ') }}. Use ports between 1024 and 65535, like 25565 or 25565-25600.</template>
            <template v-else-if="clashes.length">{{ clashes.map((c) => (c.from === c.to ? c.from : `${c.from}–${c.to}`)).join(', ') }} overlaps a range you already have.</template>
            <template v-else-if="total">{{ total }} {{ total === 1 ? 'port' : 'ports' }} in {{ parsed.out.length }} {{ parsed.out.length === 1 ? 'range' : 'ranges' }}</template>
            <template v-else>Single ports and ranges, separated by commas or spaces.</template>
          </span>
          <button type="button" class="btn btn-quiet ml-auto h-8" @click="adding = false">Cancel</button>
          <button class="btn btn-primary h-8" :disabled="!canAdd || saving">Add {{ total || '' }} {{ total === 1 ? 'port' : 'ports' }}</button>
        </div>
      </form>
    </Transition>

    <Empty v-if="!n.ports.length" title="No ports yet" body="Servers need at least one port. Add a range to get started." />
    <div v-else class="hidden grid-cols-[150px_150px_minmax(0,1fr)_minmax(0,160px)_32px] items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3 md:grid">
      <span>IP</span><span>Ports</span><span>Alias</span><span>In use</span><span />
    </div>
    <TransitionGroup name="row" tag="div">
      <div v-for="r in n.ports" :key="r.id" class="border-b border-line last:border-b-0">
        <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 px-4 py-2.5 md:grid-cols-[150px_150px_minmax(0,1fr)_minmax(0,160px)_32px]">
          <button class="flex items-center gap-2 text-left font-mono text-[12.5px] text-ink-2" @click="toggle(r.id)">
            <Ico name="right" class="text-[13px] text-ink-3 transition-transform duration-300 ease-[var(--ease-out-soft)]" :class="open.includes(r.id) && 'rotate-90'" />{{ r.ip }}
          </button>
          <span class="num font-mono text-[12.5px] md:order-none">{{ r.from === r.to ? r.from : `${r.from}–${r.to}` }}</span>
          <span v-if="live" class="truncate text-[12.5px] text-ink-2 max-md:col-span-2">{{ r.alias || 'No alias' }}</span>
          <input v-else :value="r.alias" class="field h-8 w-full !bg-transparent hover:!bg-well focus:!bg-ground max-md:col-span-2" placeholder="Add an alias" @keydown.enter="($event.target as HTMLInputElement).blur()" @blur="rename(r, $event)" />
          <div class="max-md:hidden">
            <div class="num mb-1.5 text-[11.5px] text-ink-2">{{ r.used }} of {{ r.to - r.from + 1 }}</div>
            <Meter :value="(r.used / (r.to - r.from + 1)) * 100" />
          </div>
          <Menu class="max-md:hidden" :items="[{ label: 'Copy range', icon: 'copy', run: () => copyRange(r) }, { sep: true, label: '' }, { label: r.used ? 'In use, can’t remove' : 'Remove', icon: 'trash', danger: !r.used, run: () => (r.used ? toast({ title: 'Move the servers first', body: `${r.used} servers use ports in this range.`, tone: 'bad' }) : remove(r)) }]" />
        </div>
        <div class="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]" :class="open.includes(r.id) ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
          <div class="overflow-hidden">
            <div class="pb-3 pl-[42px] pr-4">
              <div v-if="!inRange(r).length" class="text-[12.5px] text-ink-3">No server uses a port from this range yet.</div>
              <div v-else class="overflow-hidden rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
                <button v-for="x in inRange(r)" :key="x.p + x.s.id" class="flex h-9 w-full items-center gap-4 border-b border-line px-3 text-left text-[12.5px] last:border-b-0 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="go(`admin/servers/${x.s.id}`)">
                  <span class="num w-14 font-mono text-ink-2">{{ x.p }}</span>
                  <span class="min-w-0 flex-1 truncate">{{ x.s.name }}</span>
                  <span v-if="x.p !== x.s.port" class="text-ink-3">Extra</span>
                  <Ico name="right" class="text-[13px] text-ink-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </TransitionGroup>
    <template #foot>
      <span class="pl-2 text-[12px] text-ink-2">{{ live ? 'Set an alias when you add ports. ' : '' }}Aliases are what players see in the panel, like play.example.com instead of the IP.</span>
    </template>
  </Panel>
</template>

<style scoped>
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 0.22s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>

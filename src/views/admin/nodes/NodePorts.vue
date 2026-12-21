<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Check from '../../../shell/ui/Check.vue'
import Field from '../../../shell/ui/Field.vue'
import Meter from '../../../shell/ui/Meter.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { canAdmin, errorFor, run, type ApiNodeDetail } from '../../../lib/api/admin'
import { nodesApi } from '../../../lib/api/admin-nodes'
import { groupPorts, isIp, MOST_PORTS, rangeText, readPorts, type Port, type PortGroup } from '../../../lib/admin/ports'

const props = defineProps<{ node: ApiNodeDetail }>()
const emit = defineEmits<{ changed: [] }>()
const n = computed(() => props.node)

const show = ref<'all' | 'free' | 'used'>('all')
const q = ref('')
const busyPort = (p: Port) => !!p.server || !!p.reserved
const list = computed(() => {
  const t = q.value.trim().toLowerCase()
  return n.value.allocationList.filter((p) => (show.value === 'all' || busyPort(p) === (show.value === 'used')) && (!t || `${p.ip}:${p.port} ${p.alias ?? ''} ${p.note} ${p.server?.name ?? ''}`.toLowerCase().includes(t)))
})
const groups = computed(() => groupPorts(list.value))
const open = ref<string[]>([])
const toggle = (k: string) => (open.value = open.value.includes(k) ? open.value.filter((x) => x !== k) : [...open.value, k])
const most = ref<Record<string, number>>({})
const some = (g: PortGroup) => g.ports.slice(0, most.value[g.key] ?? 50)

const picked = ref<Record<string, boolean>>({})
watch(
  () => n.value.allocationList,
  (all) => {
    const here = new Set(all.map((p) => p.id))
    for (const k of Object.keys(picked.value)) if (!here.has(k)) delete picked.value[k]
  },
)
const chosen = computed(() => n.value.allocationList.filter((p) => picked.value[p.id]))
const all = (g: PortGroup) => g.ports.every((p) => picked.value[p.id])
const any = (g: PortGroup) => g.ports.some((p) => picked.value[p.id])
function pick(ports: Port[], on: boolean) {
  const next = { ...picked.value }
  for (const p of ports) next[p.id] = on
  picked.value = next
}
const clear = () => (picked.value = {})

const adding = ref(false)
const add = reactive({ ip: '', text: '', alias: '', dedicated: false })
const first = ref<HTMLInputElement>()
const read = computed(() => readPorts(add.text))
const ipBad = computed(() => add.ip.trim() !== '' && !isIp(add.ip.trim()))
const canAdd = computed(() => isIp(add.ip.trim()) && read.value.total > 0 && read.value.total <= MOST_PORTS && !read.value.bad.length)
const had = computed(() => {
  const mine = new Set(n.value.allocationList.filter((p) => p.ip === add.ip.trim()).map((p) => p.port))
  if (!mine.size) return 0
  let c = 0
  for (const r of read.value.ranges) for (let p = r.from; p <= r.to; p++) if (mine.has(p)) c++
  return c
})
const portHint = computed(() => {
  if (read.value.bad.length) return ''
  if (!read.value.total) return 'Single ports and ranges, with commas or spaces between them.'
  return `${read.value.total} ${read.value.total === 1 ? 'port' : 'ports'}${had.value ? `, ${had.value} already there` : ''}`
})
function start() {
  Object.assign(add, { ip: n.value.allocationList[0]?.ip ?? '', text: '', alias: '', dedicated: false })
  adding.value = true
  nextTick(() => first.value?.focus())
}
const busy = ref(false)
async function save() {
  if (!canAdd.value || busy.value) return
  busy.value = true
  const r = await run('Could not add the ports', () => nodesApi.addPorts(n.value.id, { ip: add.ip.trim(), ports: read.value.ranges.map(rangeText).join(','), alias: add.alias.trim() || undefined, dedicated: add.dedicated }))
  busy.value = false
  if (!r) return
  adding.value = false
  toast({ title: r.added === 1 ? 'Added 1 port' : `Added ${r.added} ports`, body: r.skipped ? `${r.skipped} were already there.` : undefined })
  emit('changed')
}

const editing = ref<Port[] | null>(null)
const e = reactive({ alias: '', note: '', dedicated: false })
const was = ref({ alias: '', note: '', dedicated: false })
const mixed = computed(() => {
  const l = editing.value ?? []
  const differ = (f: (p: Port) => unknown) => new Set(l.map(f)).size > 1
  return { alias: differ((p) => p.alias ?? ''), note: differ((p) => p.note), dedicated: differ((p) => !!p.dedicated) }
})
function edit(ports: Port[]) {
  editing.value = ports
  const m = mixed.value
  const v = { alias: m.alias ? '' : (ports[0]?.alias ?? ''), note: m.note ? '' : (ports[0]?.note ?? ''), dedicated: m.dedicated ? false : !!ports[0]?.dedicated }
  was.value = v
  Object.assign(e, v)
  wipe.value = { alias: false, note: false }
}
const wipe = ref({ alias: false, note: false })
const change = computed(() => ({
  ...(e.alias !== was.value.alias || wipe.value.alias ? { alias: e.alias.trim() || null } : {}),
  ...(e.note !== was.value.note || wipe.value.note ? { note: e.note.trim() } : {}),
  ...(e.dedicated !== was.value.dedicated ? { dedicated: e.dedicated } : {}),
}))
async function saveEdit() {
  const l = editing.value
  if (!l || busy.value || !Object.keys(change.value).length) return
  busy.value = true
  const r = await run('Could not save the ports', () => nodesApi.changePorts(n.value.id, { ids: l.map((p) => p.id), ...change.value }))
  busy.value = false
  if (!r) return
  editing.value = null
  clear()
  toast({ title: r.changed === 1 ? 'Port saved' : `Saved ${r.changed} ports` })
  emit('changed')
}

const removing = ref<Port[] | null>(null)
const free = computed(() => (removing.value ?? []).filter((p) => !busyPort(p)))
async function remove() {
  if (busy.value || !free.value.length) return
  busy.value = true
  const ids = free.value.map((p) => p.id)
  let removed = 0
  for (let i = 0; i < ids.length; i += 5000) {
    const r = await run('Could not remove the ports', () => nodesApi.removePorts(n.value.id, ids.slice(i, i + 5000)))
    if (!r) break
    removed += r.removed
  }
  busy.value = false
  removing.value = null
  clear()
  if (removed) toast({ title: removed === 1 ? 'Removed 1 port' : `Removed ${removed} ports`, tone: 'info' })
  emit('changed')
}

const may = canAdmin('admin.nodes.edit')
const menu = (g: PortGroup): MenuItem[] => [
  { label: 'Edit', icon: 'edit', run: () => edit(g.ports) },
  { sep: true, label: '' },
  { label: g.used ? 'Remove the free ones' : 'Remove', icon: 'trash', danger: true, run: () => (removing.value = g.ports) },
]
const used = (p: Port) => (p.reserved ? 'Held for a server that is moving here' : p.server ? [p.server.main ? '' : 'Extra port', p.server.variable].filter(Boolean).join(', ') : '')
const cols = '20px minmax(0,1.2fr) minmax(0,1fr) minmax(0,1.1fr) minmax(0,0.9fr) 32px'
</script>

<template>
  <div>
    <Panel flush>
      <template #head>
        <Seg v-model="show" :options="[{ id: 'all', label: 'All', count: n.allocations.total }, { id: 'free', label: 'Free', count: n.allocations.total - n.allocations.used }, { id: 'used', label: 'In use', count: n.allocations.used }]" />
        <label class="field field-wrap w-full sm:w-52"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Port, alias, note or server" /></label>
      </template>
      <template v-if="may" #actions><button class="btn btn-primary" @click="start"><Ico name="plus" class="text-[15px]" />Add ports</button></template>

      <div v-if="may && chosen.length" class="flex flex-wrap items-center gap-1 border-b border-line px-4 py-1.5 text-[12.5px]">
        <span class="num mr-2 font-medium">{{ chosen.length }} selected</span>
        <button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="edit(chosen)"><Ico name="edit" class="text-[13px]" />Edit</button>
        <button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" :disabled="chosen.every(busyPort)" @click="removing = chosen"><Ico name="trash" class="text-[13px]" />Remove</button>
        <button class="btn ml-auto h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="clear">Clear</button>
      </div>

      <Empty v-if="!n.allocationList.length" title="No ports yet" body="Every server needs at least one. Add a range to get started."><button v-if="may" class="btn btn-quiet" @click="start"><Ico name="plus" class="text-[15px]" />Add ports</button></Empty>
      <Empty v-else-if="!groups.length" title="No ports match" body="Try another filter."><button class="btn btn-quiet" @click="((show = 'all'), (q = ''))">Show all</button></Empty>
      <template v-else>
        <div class="ahead items-center gap-4 border-b border-line px-4 py-2 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span /><span>Ports</span><span>IP</span><span>Alias</span><span>In use</span><span /></div>
        <div v-for="g in groups" :key="g.key" class="border-b border-line last:border-b-0">
          <div class="prow grid items-center gap-x-4 gap-y-1 px-4 py-2.5 text-[12.5px]" :style="{ '--cols': cols }">
            <span v-if="!may" />
            <Check v-else :model-value="all(g)" :indeterminate="any(g)" :aria-label="`Select ${rangeText(g)}`" @update:model-value="(v: boolean) => pick(g.ports, v)" />
            <button class="flex min-w-0 items-center gap-2 text-left font-mono" :aria-expanded="open.includes(g.key)" @click="toggle(g.key)">
              <Ico name="right" class="text-[13px] text-ink-3 transition-transform duration-200" :class="open.includes(g.key) && 'rotate-90'" /><span class="num truncate">{{ rangeText(g) }}</span>
            </button>
            <span class="truncate font-mono text-[12px] text-ink-2 max-md:hidden">{{ g.ip }}</span>
            <span class="min-w-0 max-md:hidden"><span class="block truncate text-ink-2">{{ g.alias || 'None' }}</span><span v-if="g.dedicated" class="block text-[12px] text-ink-2">Dedicated</span></span>
            <span class="max-md:hidden"><span class="num mb-1.5 block text-[11.5px] text-ink-2">{{ g.used }} of {{ g.ports.length }}</span><Meter :value="(g.used / g.ports.length) * 100" tone="bg-ink-2" /></span>
            <Menu v-if="may" :items="menu(g)" />
          </div>
          <div v-if="open.includes(g.key)" class="px-4 pb-3 md:pl-[52px]">
            <div class="overflow-hidden rounded-[var(--r-inner)] bg-ground shadow-[0_0_0_1px_var(--color-line)]">
              <div v-for="p in some(g)" :key="p.id" class="flex min-h-9 items-center gap-3 border-b border-line px-3 py-1.5 text-[12.5px] last:border-b-0">
                <Check :model-value="!!picked[p.id]" :aria-label="`Select ${p.port}`" @update:model-value="(v: boolean) => pick([p], v)" />
                <span class="num w-12 shrink-0 font-mono">{{ p.port }}</span>
                <span class="min-w-0 flex-1 truncate">
                  <button v-if="p.server && canAdmin('admin.servers.read')" class="max-w-full truncate font-medium hover:underline" @click="go(`admin/servers/${p.server.id}`)">{{ p.server.name }}</button>
                  <span v-else-if="p.server" class="font-medium">{{ p.server.name }}</span>
                  <span v-else-if="!p.reserved" class="text-ink-2">Free</span>
                  <span v-if="used(p)" class="text-ink-2">{{ p.server ? ', ' : '' }}{{ used(p) }}</span>
                </span>
                <span class="min-w-0 max-w-[45%] truncate text-ink-2">{{ p.note }}</span>
                <button v-if="may" class="icon-btn size-7 shrink-0" title="Edit" @click="edit([p])"><Ico name="edit" class="text-[13px]" /></button>
              </div>
            </div>
            <button v-if="g.ports.length > some(g).length" class="btn mt-2 h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="most[g.key] = (most[g.key] ?? 50) + 200">Show more, {{ g.ports.length - some(g).length }} left</button>
          </div>
        </div>
      </template>
      <template #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">Players see the alias instead of the IP. Dedicated ports are only given out when an admin picks them.</span></template>
    </Panel>

    <Modal v-if="adding" title="Add ports" :width="480" @close="!busy && (adding = false)">
      <form class="grid grid-cols-[minmax(0,1fr)] gap-4" @submit.prevent="save">
        <Field label="IP they listen on" :error="ipBad ? 'Use an IP address like 203.0.113.10.' : errorFor('ip')"><input ref="first" v-model="add.ip" class="field h-9 w-full font-mono text-[12.5px]" placeholder="203.0.113.10" spellcheck="false" /></Field>
        <Field label="Ports" :error="read.bad.length ? `Can't read ${read.bad.join(', ')}. Use 1024 to 65535, like 25565 or 25565-25600.` : read.total > MOST_PORTS ? `Add at most ${MOST_PORTS} at a time.` : errorFor('ports')" :hint="portHint"><input v-model="add.text" class="field h-9 w-full font-mono text-[12.5px]" placeholder="25565-25600, 27015" spellcheck="false" /></Field>
        <Field label="Alias" :error="errorFor('alias')" hint="Optional. A domain name players see instead of the IP."><input v-model="add.alias" class="field h-9 w-full font-mono text-[12.5px]" placeholder="play.example.com" spellcheck="false" /></Field>
        <Check v-model="add.dedicated" hint="New servers never get them on their own.">Only for servers an admin picks</Check>
        <button class="hidden" />
      </form>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="adding = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!canAdd || busy" @click="save"><Spin v-if="busy" />Add ports</button>
      </template>
    </Modal>

    <Modal v-if="editing" :title="editing.length === 1 ? `Edit port ${editing[0]!.port}` : `Edit ${editing.length} ports`" :body="mixed.alias || mixed.note ? 'They do not all have the same values now. What you leave alone stays as it is.' : undefined" @close="!busy && (editing = null)">
      <form class="grid grid-cols-[minmax(0,1fr)] gap-4" @submit.prevent="saveEdit">
        <Field label="Alias" :error="errorFor('alias')"><input v-model="e.alias" class="field h-9 w-full font-mono text-[12.5px]" :placeholder="mixed.alias && !wipe.alias ? 'Different ones' : 'play.example.com'" spellcheck="false" /></Field>
        <Check v-if="mixed.alias && !e.alias" v-model="wipe.alias">Take the alias off all of them</Check>
        <Field label="Note" :error="errorFor('note')"><input v-model="e.note" class="field h-9 w-full" maxlength="255" :placeholder="mixed.note && !wipe.note ? 'Different ones' : 'Only staff see this until a server gets it'" /></Field>
        <Check v-if="mixed.note && !e.note" v-model="wipe.note">Take the note off all of them</Check>
        <Check v-model="e.dedicated" hint="New servers never get them on their own.">Only for servers an admin picks</Check>
        <button class="hidden" />
      </form>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="editing = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy || !Object.keys(change).length" @click="saveEdit"><Spin v-if="busy" />Save</button>
      </template>
    </Modal>

    <Modal v-if="removing" :title="free.length === 1 ? `Remove port ${free[0]!.port}?` : `Remove ${free.length} ports?`" :body="free.length < removing.length ? `${removing.length - free.length} of the ones you picked are in use and stay.` : 'No server uses them. You can add them again later.'" @close="!busy && (removing = null)">
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="busy || !free.length" @click="remove"><Ico name="trash" class="text-[14px]" />{{ busy ? 'Removing' : 'Remove' }}</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.prow {
  grid-template-columns: 20px minmax(0, 1fr) 32px;
}
@media (min-width: 768px) {
  .prow {
    grid-template-columns: var(--cols);
  }
}
</style>

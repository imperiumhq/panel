<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, reactive, ref } from 'vue'
import Ico, { type IconRole } from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Check from '../../../shell/ui/Check.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Usage from '../../../shell/admin/ui/Usage.vue'
import DeleteMany from './DeleteMany.vue'
import MoveMany from './MoveMany.vue'
import MoveQueue from './MoveQueue.vue'
import SuspendDialog from './SuspendDialog.vue'
import { gameLabel, gameOf } from '../../../lib/app/games'
import { go, openServer } from '../../../lib/app/route'
import { adminState, canAdmin, loadServers } from '../../../lib/api/admin'
import { eachOf, serversApi, tellMany } from '../../../lib/api/admin-servers'
import { message } from '../../../lib/api/client'
import { toast } from '../../../lib/toast'
import { servers, type AdminServer, type ServerStatus } from '../../../lib/admin/data'
import { take } from '../../../lib/admin/nav'
import { choices, matching, sorted, type Filters, type Sort, type SortKey } from '../../../lib/admin/server-list'
import { signalsFor, type Signal } from '../../../lib/admin/server-notes'
import { gb, serverDot, serverText, softwareName } from '../../../lib/admin/ui'
import { useGrow } from '../../../lib/grow'

const none = (): Filters => ({ q: '', status: 'all', node: 'all', owner: 'all', game: 'all', template: 'all' })
const f = reactive<Filters>({ ...none(), status: take('status') ?? 'all', node: take('node') ?? 'all', owner: take('owner') ?? 'all' })
const sort = reactive<Sort>({ key: 'made', down: true })
const picked = ref<Record<string, boolean>>({})

const found = computed(() => matching(servers, f))
const shown = computed(() => sorted(found.value, sort))
const end = ref<HTMLElement>()
const rows = useGrow(shown, end)
const selected = computed(() => servers.filter((s) => picked.value[s.id]))
const allOn = computed(() => shown.value.length > 0 && shown.value.every((s) => picked.value[s.id]))
const filtered = computed(() => JSON.stringify(f) !== JSON.stringify(none()))
const reset = () => Object.assign(f, none())

function setAll(v: boolean) {
  const next = { ...picked.value }
  for (const s of shown.value) next[s.id] = v
  picked.value = next
}
const clear = () => (picked.value = {})

function by(key: SortKey) {
  if (sort.key !== key) Object.assign(sort, { key, down: key === 'memory' || key === 'cpu' })
  else if (sort.down === (key === 'memory' || key === 'cpu')) sort.down = !sort.down
  else Object.assign(sort, { key: 'made', down: true })
}
const heads: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Server' },
  { key: 'owner', label: 'Owner' },
  { key: 'node', label: 'Node' },
  { key: 'status', label: 'Status' },
  { key: 'memory', label: 'Memory' },
  { key: 'cpu', label: 'CPU' },
]

const statuses: ServerStatus[] = ['running', 'starting', 'stopping', 'offline', 'installing', 'moving', 'crashed', 'failed', 'suspended', 'unknown']
const statusOpts = [{ value: 'all', label: 'Any status' }, { value: 'problems', label: 'Needs attention', hint: 'Crashed, failed to install, no answer, or changes waiting' }, ...statuses.map((s) => ({ value: s as string, label: serverText[s] })), { value: 'waiting', label: 'Changes waiting', hint: 'Saved, but not on the node yet' }]
const nodeOpts = computed(() => [{ value: 'all', label: 'Any node' }, ...choices(servers, (s) => s.node, (s) => s.nodeName ?? '')])
const ownerOpts = computed(() => [{ value: 'all', label: 'Any owner' }, ...choices(servers, (s) => String(s.owner), (s) => s.ownerName ?? '')])
const gameOpts = computed(() => [{ value: 'all', label: 'Any game' }, ...choices(servers, (s) => s.game, (s) => {
  const g = gameOf(s.game)
  return g ? gameLabel(g) : s.game
})])
const templateOpts = computed(() => [{ value: 'all', label: 'Any template' }, ...choices(f.game === 'all' ? servers : servers.filter((s) => s.game === f.game), (s) => s.template ?? '', (s) => s.templateName ?? '')])

const may = { power: canAdmin('admin.servers.power'), edit: canAdmin('admin.servers.edit'), suspend: canAdmin('admin.servers.suspend'), remove: canAdmin('admin.servers.delete') }
const picks = Object.values(may).some(Boolean)

const doing = ref<{ what: string; done: number; of: number } | null>(null)
async function many(list: AdminServer[], what: string, work: (s: AdminServer) => Promise<unknown>, title: (n: number) => string, body?: string | (() => string)) {
  if (doing.value || !list.length) return
  doing.value = { what, done: 0, of: list.length }
  const r = await eachOf(list, work, (done) => doing.value && (doing.value.done = done))
  doing.value = null
  clear()
  tellMany(r, title, typeof body === 'function' ? body() : body)
}
const count = (list: AdminServer[]) => (n: number) => (n === 1 && list.length === 1 ? list[0]!.name : `${n} ${n === 1 ? 'server' : 'servers'}`)

const suspending = ref<AdminServer[] | null>(null)
function suspend(reason: string) {
  const list = suspending.value ?? []
  suspending.value = null
  let away = 0
  return many(
    list,
    'Suspending',
    (s) =>
      serversApi.suspend(s.id, true, reason).then((r) => {
        s.status = 'suspended'
        if (r.synced === false) away++
      }),
    (n) => `Suspended ${count(list)(n)}`,
    () => (away ? `${away === 1 ? 'The node of one does' : `The nodes of ${away} do`} not answer, so ${away === 1 ? 'it keeps' : 'they keep'} running until the node is back. Files are kept.` : 'Nobody can start them. Files are kept.'),
  )
}
const unsuspend = (list: AdminServer[]) => many(list, 'Lifting', (s) => serversApi.suspend(s.id, false).then(() => (s.status = 'unknown')), (n) => `Unsuspended ${count(list)(n)}`)

const reinstalling = ref<AdminServer[] | null>(null)
function reinstall() {
  const list = reinstalling.value ?? []
  reinstalling.value = null
  return many(list, 'Reinstalling', (s) => serversApi.reinstall(s.id).then(() => (s.status = 'installing')), (n) => `Reinstalling ${count(list)(n)}`)
}

const deleting = ref<AdminServer[] | null>(null)
function remove(ids: string[], locked: boolean) {
  const list = (deleting.value ?? []).filter((s) => ids.includes(s.id))
  deleting.value = null
  let waiting = 0
  return many(
    list,
    'Deleting',
    async (s) => {
      const r = await serversApi.remove(s.id, { locked })
      if (r.waiting) waiting++
      const i = servers.findIndex((x) => x.id === s.id)
      if (i >= 0) servers.splice(i, 1)
    },
    (n) => `Deleted ${count(list)(n)}`,
  ).then(async () => {
    if (waiting) toast({ title: 'Some files are still on a node', body: 'A node that held old backups did not answer. It removes them when it is back.', tone: 'info' }, 6000)
    await loadServers().catch(() => {})
  })
}

const verb: Record<Signal, { now: string; label: string; icon: IconRole }> = { start: { now: 'Starting', label: 'Start', icon: 'play' }, stop: { now: 'Stopping', label: 'Stop', icon: 'stop' }, restart: { now: 'Restarting', label: 'Restart', icon: 'restart' }, kill: { now: 'Force stopping', label: 'Force stop', icon: 'ban' } }
const signals = (s: AdminServer) => signalsFor(s.rawStatus ?? null, s.status)
const powering = ref<{ signal: Signal; list: AdminServer[] } | null>(null)
function power(signal: Signal, list: AdminServer[]) {
  powering.value = null
  return many(list, verb[signal].now, (s) => serversApi.power(s.id, signal), (n) => `${verb[signal].now} ${count(list)(n)}`)
}
const canDo = (signal: Signal) => selected.value.filter((s) => signals(s).includes(signal))
function ask(signal: Signal) {
  const list = canDo(signal)
  if (signal === 'start') power(signal, list)
  else powering.value = { signal, list }
}

const moving = ref<AdminServer[] | null>(null)
const held = computed(() => selected.value.filter((s) => s.status === 'suspended'))
type Bulk = { label: string; icon: IconRole; off?: boolean; run: () => void }
const holdOrLift = computed<Bulk>(() =>
  held.value.length === selected.value.length ? { label: 'Unsuspend', icon: 'play', run: () => void unsuspend(held.value) } : { label: 'Suspend', icon: 'ban', run: () => (suspending.value = selected.value.filter((s) => s.status !== 'suspended')) },
)
const bulk = computed<Bulk[]>(() => [
  ...(may.power
    ? ([
        { label: 'Start', icon: 'play', off: !canDo('start').length, run: () => ask('start') },
        { label: 'Restart', icon: 'restart', off: !canDo('restart').length, run: () => ask('restart') },
        { label: 'Stop', icon: 'stop', off: !canDo('stop').length, run: () => ask('stop') },
      ] as Bulk[])
    : []),
  ...(may.suspend ? [holdOrLift.value] : []),
  ...(may.edit ? [{ label: 'Move', icon: 'swap', run: () => (moving.value = [...selected.value]) } as Bulk] : []),
  ...(may.remove ? ([{ label: 'Reinstall', icon: 'wrench', run: () => (reinstalling.value = [...selected.value]) }, { label: 'Delete', icon: 'trash', run: () => (deleting.value = [...selected.value]) }] as Bulk[]) : []),
])

function items(s: AdminServer): MenuItem[] {
  return [
    { label: 'Open', icon: 'arrowright', run: () => go(`admin/servers/${s.id}`) },
    ...(canAdmin('admin') ? [{ label: 'Open its console', icon: 'console', run: () => openServer('console', s.id) } as MenuItem] : []),
    { sep: true, label: '' },
    ...signals(s).filter((x) => may.power && x !== 'kill').map((x) => ({ label: verb[x].label, icon: verb[x].icon, run: () => void power(x, [s]) })),
    ...(may.suspend ? [s.status === 'suspended' ? ({ label: 'Unsuspend', icon: 'play', run: () => void unsuspend([s]) } as MenuItem) : ({ label: 'Suspend', icon: 'ban', run: () => (suspending.value = [s]) } as MenuItem)] : []),
    ...(may.edit ? [{ label: 'Move to another node', icon: 'swap', run: () => go(`admin/servers/${s.id}/move`) } as MenuItem] : []),
    ...(may.remove ? [{ label: 'Reinstall', icon: 'wrench', run: () => (reinstalling.value = [s]) } as MenuItem] : []),
  ]
}

const again = ref(false)
async function retry() {
  again.value = true
  try {
    await loadServers()
    adminState.error = ''
  } catch (e) {
    toast({ title: 'Servers did not load', body: message(e), tone: 'bad' })
  } finally {
    again.value = false
  }
}

const live = (s: AdminServer) => !['offline', 'unknown', 'suspended', 'failed', 'crashed', 'installing', 'moving'].includes(s.status)
const used = (s: AdminServer) => (live(s) ? `${gb(s.memUsed)}${s.memory ? ` of ${gb(s.memory)}` : ''}` : s.memory ? gb(s.memory) : 'No limit')
const cols = `${picks ? '28px ' : ''}minmax(0,1.6fr) minmax(0,0.8fr) minmax(0,0.8fr) 116px minmax(0,0.95fr) 56px 32px`
</script>

<template>
  <div>
    <PageHead title="Servers" body="Every server on the panel, whoever owns it.">
      <button v-if="canAdmin('admin.servers.create')" class="btn btn-primary" @click="go('admin/servers/new')"><Ico name="plus" class="text-[15px]" />Create server</button>
    </PageHead>

    <MoveQueue />
    <Loaded>
      <template #skeleton><SkelTable :cols="cols.replace('28px ', '')" :n="7" :rows="9" :h="56" /></template>

      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-56">
              <Ico name="search" class="text-[14px] text-ink-3" />
              <input v-model="f.q" placeholder="Name, owner, ID or address" />
              <button v-if="f.q" class="text-ink-3 hover:text-ink" title="Clear" @click="f.q = ''"><Ico name="close" class="text-[13px]" /></button>
            </label>
            <Select v-model="f.status" class="w-[calc(50%-4px)] sm:w-[144px]" :menu-width="230" :options="statusOpts" />
            <Select v-model="f.node" class="w-[calc(50%-4px)] sm:w-[132px]" :menu-width="200" :options="nodeOpts" />
            <Select v-model="f.owner" class="w-[calc(50%-4px)] sm:w-[132px]" searchable :menu-width="220" :options="ownerOpts" />
            <Select v-model="f.game" class="w-[calc(50%-4px)] sm:w-[132px]" :menu-width="220" :options="gameOpts" @update:model-value="f.template = 'all'" />
            <Select v-model="f.template" class="w-[calc(50%-4px)] sm:w-[140px]" :menu-width="220" :options="templateOpts" />
            <button v-if="filtered" class="btn h-8 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="reset">Clear</button>
          </div>
        </template>

        <div class="relative">
          <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-2" :style="{ '--cols': cols }">
            <Check v-if="picks" :model-value="allOn" :indeterminate="selected.length > 0" aria-label="Select all" @update:model-value="setAll" />
            <button v-for="h in heads" :key="h.key" class="flex min-w-0 items-center gap-1 text-left hover:text-ink" :class="sort.key === h.key && 'text-ink'" :aria-label="`Sort by ${h.label.toLowerCase()}`" @click="by(h.key)">
              {{ h.label }}<Ico v-if="sort.key === h.key" name="down" class="text-[12px]" :class="!sort.down && 'rotate-180'" />
            </button>
            <span />
          </div>
          <Transition name="bulk">
            <div v-if="selected.length || doing" class="scroll-thin absolute inset-x-0 top-0 z-[2] flex h-9 items-center gap-1 overflow-x-auto border-b border-line bg-ground px-4 text-[12.5px] max-md:static max-md:h-11">
              <template v-if="doing"><Spin :size="13" /><span class="num ml-2 font-medium">{{ doing.what }}, {{ doing.done }} of {{ doing.of }}</span></template>
              <template v-else>
                <Check :model-value="allOn" class="mr-3 max-md:hidden" @update:model-value="setAll" />
                <span class="num mr-2 shrink-0 font-medium">{{ selected.length }} selected</span>
                <button v-for="b in bulk" :key="b.label" class="btn h-7 shrink-0 px-2 text-[12.5px] text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] hover:text-ink" :disabled="b.off" @click="b.run()"><Ico :name="b.icon" class="text-[13px]" />{{ b.label }}</button>
                <button class="btn ml-auto h-7 shrink-0 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="clear">Clear</button>
              </template>
            </div>
          </Transition>
        </div>

        <Empty v-if="!servers.length && adminState.error" title="Can't load the servers" :body="adminState.error"><button class="btn btn-quiet" :disabled="again" @click="retry"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
        <Empty v-else-if="!servers.length" title="No servers yet" body="Make the first one, or bring servers over from an old panel." />
        <Empty v-else-if="!shown.length" title="No servers match" body="Try fewer filters, or search by owner or server ID."><button class="btn btn-quiet" @click="reset">Clear filters</button></Empty>
        <div>
          <div
            v-for="s in rows"
            :key="s.id"
            class="arow cursor-pointer items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2.5 last:border-b-0"
            :class="picked[s.id] ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hov'"
            :style="{ '--cols': cols }"
            @click="go(`admin/servers/${s.id}`)"
          >
            <span v-if="picks" class="max-md:hidden" @click.stop><Check v-model="picked[s.id]" :aria-label="`Select ${s.name}`" /></span>
            <span class="flex min-w-0 items-center gap-3">
              <ServerIcon :game="s.game" :loader="s.software" :size="26" />
              <span class="min-w-0">
                <button class="block max-w-full truncate text-left text-[13px] font-medium" @click.stop="go(`admin/servers/${s.id}`)">{{ s.name }}</button>
                <span class="block truncate text-[12px] text-ink-2">{{ s.templateName || softwareName(s.game, s.software) }}<span class="md:hidden">, {{ s.ownerName }}</span></span>
              </span>
            </span>
            <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ s.ownerName }}</span>
            <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ s.nodeName }}</span>
            <span class="min-w-0 text-[12.5px]"><span class="flex items-center gap-2"><StateIcon :tone="serverDot[s.status]" /><span class="truncate" :class="(s.status === 'crashed' || s.status === 'failed') && 'text-bad'">{{ serverText[s.status] }}</span></span><span v-if="s.waiting" class="block truncate text-[12px] text-ink-2">Changes waiting</span></span>
            <Usage class="max-md:hidden" :value="live(s) && s.memory ? (s.memUsed / s.memory) * 100 : 0" :text="used(s)" />
            <span class="num text-[12.5px] text-ink-2 max-md:hidden">{{ live(s) ? `${s.cpuUsed}%` : '' }}</span>
            <span class="flex justify-end max-md:hidden" @click.stop><Menu :items="items(s)" /></span>
          </div>
        </div>
        <div ref="end" />
        <template #foot>
          <span class="num pl-2 text-[12px] text-ink-2">{{ shown.length === servers.length ? `${servers.length} servers` : `${shown.length} of ${servers.length} servers` }}, {{ gb(shown.reduce((a, s) => a + s.memory, 0)) }} of memory{{ adminState.filling ? '. Loading more' : '' }}</span>
        </template>
      </Panel>
    </Loaded>

    <SuspendDialog v-if="suspending" :names="suspending.map((s) => s.name)" @close="suspending = null" @confirm="suspend" />
    <DeleteMany v-if="deleting" :list="deleting" @close="deleting = null" @confirm="remove" />
    <MoveMany v-if="moving" :list="moving" @close="moving = null" @started="((moving = null), clear())" />
    <Modal v-if="powering" :title="`${verb[powering.signal].label} ${powering.list.length === 1 ? powering.list[0]!.name : `${powering.list.length} servers`}?`" body="Players on them are disconnected." @close="powering = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="powering = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="power(powering.signal, powering.list)">{{ verb[powering.signal].label }}</button>
      </template>
    </Modal>
    <Modal v-if="reinstalling" :title="reinstalling.length === 1 ? `Reinstall ${reinstalling[0]!.name}?` : `Reinstall ${reinstalling.length} servers?`" :body="`${reinstalling.length === 1 ? 'Its' : 'Their'} template's install script runs again. ${reinstalling.length === 1 ? 'If it is on, it stops' : 'Servers that are on stop'} first. Files stay, but the script can replace the ones it downloads.`" @close="reinstalling = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="reinstalling = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="reinstall"><Ico name="wrench" class="text-[14px]" />Reinstall</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.bulk-enter-active,
.bulk-leave-active {
  transition:
    opacity 0.18s var(--ease-out-soft),
    transform 0.22s var(--ease-out-soft);
}
.bulk-enter-from,
.bulk-leave-to {
  opacity: 0;
  transform: translateY(-3px);
}
</style>

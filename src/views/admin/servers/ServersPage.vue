<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Check from '../../../shell/ui/Check.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Usage from '../../../shell/admin/ui/Usage.vue'
import { games, gameLabel } from '../../../lib/app/games'
import { go, openServer } from '../../../lib/app/route'
import { live } from '../../../lib/api/client'
import { reinstallServer, suspendServer, transferServer } from '../../../lib/api/admin'
import { toast } from '../../../lib/toast'
import { nodeOf, nodes, servers, userOf, users, type AdminServer, type ServerStatus } from '../../../lib/admin/data'
import { take } from '../../../lib/admin/nav'
import { serverDot, serverText, softwareName } from '../../../lib/admin/ui'

const status = ref<string>(take('status') ?? 'all')
const node = ref<string>(take('node') ?? 'all')
const owner = ref<string>(take('owner') ?? 'all')
const game = ref('all')
const q = ref('')
const picked = ref<Record<string, boolean>>({})

const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  return servers.filter(
    (s) =>
      (status.value === 'all' || (status.value === 'problems' ? s.status === 'crashed' || nodeOf(s.node)?.status === 'offline' : s.status === status.value)) &&
      (node.value === 'all' || s.node === node.value) &&
      (owner.value === 'all' || String(s.owner) === owner.value) &&
      (game.value === 'all' || s.game === game.value) &&
      (!t || `${s.name} ${s.id} ${s.uuid} ${userOf(s.owner)?.name}`.toLowerCase().includes(t)),
  )
})
const selected = computed(() => servers.filter((s) => picked.value[s.id]))
const allOn = computed(() => shown.value.length > 0 && shown.value.every((s) => picked.value[s.id]))
const filtered = computed(() => status.value !== 'all' || node.value !== 'all' || owner.value !== 'all' || game.value !== 'all' || !!q.value)

function setAll(v: boolean) {
  const next = { ...picked.value }
  for (const s of shown.value) next[s.id] = v
  picked.value = next
}
function clear() {
  picked.value = {}
}
function reset() {
  status.value = 'all'
  node.value = 'all'
  owner.value = 'all'
  game.value = 'all'
  q.value = ''
}

const statusOpts = [
  { value: 'all', label: 'Any status' },
  { value: 'problems', label: 'Needs attention', hint: 'Crashed, or on an offline node' },
  ...(['running', 'offline', 'starting', 'installing', 'moving', 'crashed', 'suspended'] as ServerStatus[]).map((s) => ({ value: s, label: serverText[s], dot: undefined })),
]

async function suspend(list: AdminServer[], on: boolean) {
  if (live) {
    clear()
    let n = 0
    for (const s of list) if (s.status !== (on ? 'suspended' : 'offline') && (await suspendServer(s, on))) n++
    if (n) toast({ title: `${on ? 'Suspended' : 'Unsuspended'} ${n === 1 ? list[0].name : `${n} servers`}`, body: on ? 'They stopped and their owners can’t start them.' : 'Owners can start them again.' })
    return
  }
  const before = list.map((s) => [s, s.status] as const)
  for (const s of list) s.status = on ? 'suspended' : 'offline'
  clear()
  toast({ title: `${on ? 'Suspended' : 'Unsuspended'} ${list.length === 1 ? list[0].name : `${list.length} servers`}`, body: on ? 'They stopped and their owners can’t start them.' : 'Owners can start them again.', action: { label: 'Undo', run: () => before.forEach(([s, v]) => (s.status = v)) } })
}

const moving = ref<AdminServer[] | null>(null)
const target = ref('fsn2')
async function move() {
  const list = moving.value ?? []
  const to = target.value
  moving.value = null
  clear()
  if (live) {
    let n = 0
    for (const s of list) if (await transferServer(s, to)) n++
    if (n) toast({ title: `Moving ${n === 1 ? list[0].name : `${n} servers`}`, body: `To ${nodeOf(to)?.name}. Each one stops for about a minute.`, tone: 'info' })
    return
  }
  list.forEach((s, i) => {
    const was = s.status
    s.status = 'moving'
    setTimeout(() => {
      s.node = to
      s.status = was === 'moving' ? 'running' : was
    }, 2200 + i * 900)
  })
  toast({ title: `Moving ${list.length === 1 ? list[0].name : `${list.length} servers`}`, body: `To ${nodeOf(to)?.name}. Each one stops for about a minute.`, tone: 'info' })
}

const reinstalling = ref<AdminServer[] | null>(null)
async function reinstall() {
  const list = reinstalling.value ?? []
  reinstalling.value = null
  clear()
  if (live) {
    let n = 0
    for (const s of list) if (await reinstallServer(s)) n++
    if (n) toast({ title: `Reinstalling ${n === 1 ? list[0].name : `${n} servers`}`, body: 'The install script runs again. Files are kept.', tone: 'info' })
    return
  }
  list.forEach((s, i) => {
    s.status = 'installing'
    setTimeout(() => (s.status = 'offline'), 3000 + i * 700)
  })
  toast({ title: `Reinstalling ${list.length === 1 ? list[0].name : `${list.length} servers`}`, body: 'The install script runs again. Files are kept.', tone: 'info' })
}

function items(s: AdminServer): MenuItem[] {
  return [
    { label: 'Open', icon: 'arrowright', run: () => go(`admin/servers/${s.id}`) },
    { label: 'Open as owner', icon: 'popout', run: () => (live ? openServer(undefined, s.id) : go('')) },
    { sep: true, label: '' },
    s.status === 'suspended' ? { label: 'Unsuspend', icon: 'play', run: () => suspend([s], false) } : { label: 'Suspend', icon: 'ban', run: () => suspend([s], true) },
    { label: 'Move to another node', icon: 'swap', run: () => ((moving.value = [s]), (target.value = nodes.find((n) => n.id !== s.node && n.status === 'online')?.id ?? '')) },
    { label: 'Reinstall', icon: 'restart', run: () => (reinstalling.value = [s]) },
  ]
}

const cols = '28px minmax(0,1.6fr) minmax(0,0.9fr) minmax(0,0.9fr) 104px minmax(0,0.9fr) 64px 32px'
</script>

<template>
  <div>
    <PageHead title="Servers" body="Every server on the panel, whoever owns it.">
      <button class="btn btn-primary" @click="go('new')"><Ico name="plus" class="text-[15px]" />Create server</button>
    </PageHead>

    <Loaded id="admin-servers">
      <template #skeleton><SkelTable :cols="cols.replace('28px ', '')" :n="7" :rows="9" :h="56" /></template>

      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-56">
              <Ico name="search" class="text-[14px] text-ink-3" />
              <input v-model="q" placeholder="Name, owner or ID" />
              <button v-if="q" class="text-ink-3 hover:text-ink" title="Clear" @click="q = ''"><Ico name="close" class="text-[13px]" /></button>
            </label>
            <Select v-model="status" class="w-[calc(50%-4px)] sm:w-[150px]" :options="statusOpts" />
            <Select v-model="node" class="w-[calc(50%-4px)] sm:w-[150px]" :options="[{ value: 'all', label: 'Any node' }, ...nodes.map((n) => ({ value: n.id, label: n.name }))]" />
            <Select v-model="game" class="w-[calc(50%-4px)] sm:w-[160px]" :options="[{ value: 'all', label: 'Any game' }, ...games.map((g) => ({ value: g.id, label: gameLabel(g) }))]" />
            <Select v-model="owner" class="w-[calc(50%-4px)] sm:w-[150px]" searchable :menu-width="240" :options="[{ value: 'all', label: 'Any owner' }, ...users.map((u) => ({ value: String(u.id), label: u.name, hint: u.email }))]" />
            <button v-if="filtered" class="btn h-8 px-2 text-[12.5px] text-ink-3 hover:text-ink" @click="reset">Clear</button>
          </div>
        </template>

        <div class="relative">
          <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-3" :style="{ '--cols': cols }">
            <Check :model-value="allOn" @update:model-value="setAll" />
            <span>Server</span><span>Owner</span><span>Node</span><span>Status</span><span>Memory</span><span class="text-right">Port</span><span />
          </div>
          <Transition name="bulk">
            <div v-if="selected.length" class="absolute inset-x-0 top-0 z-[2] flex h-9 items-center gap-1 border-b border-line bg-ground px-4 text-[12.5px] max-md:static max-md:h-11">
              <Check :model-value="allOn" class="mr-3 max-md:hidden" @update:model-value="setAll" />
              <span class="num mr-2 font-medium">{{ selected.length }} selected</span>
              <button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] hover:text-ink" @click="suspend(selected, !selected.every((s) => s.status === 'suspended'))"><Ico name="ban" class="text-[13px]" />{{ selected.every((s) => s.status === 'suspended') ? 'Unsuspend' : 'Suspend' }}</button>
              <button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] hover:text-ink" @click="moving = [...selected]"><Ico name="swap" class="text-[13px]" />Move</button>
              <button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] hover:text-ink" @click="reinstalling = [...selected]"><Ico name="restart" class="text-[13px]" />Reinstall</button>
              <button class="btn ml-auto h-7 px-2 text-[12.5px] text-ink-3 hover:text-ink" @click="clear">Clear</button>
            </div>
          </Transition>
        </div>

        <Empty v-if="!shown.length" title="No servers match" body="Try fewer filters, or search by owner or server ID."><button class="btn btn-quiet" @click="reset">Clear filters</button></Empty>
        <div
          v-for="s in shown"
          :key="s.id"
          class="srow grid cursor-pointer items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2.5 last:border-b-0"
          :class="picked[s.id] ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hov'"
          :style="{ '--cols': cols }"
          @click="go(`admin/servers/${s.id}`)"
        >
          <span class="max-md:hidden" @click.stop><Check v-model="picked[s.id]" /></span>
          <span class="flex min-w-0 items-center gap-3">
            <ServerIcon :game="s.game" :loader="s.software" :size="26" />
            <span class="min-w-0">
              <span class="block truncate text-[13px] font-medium">{{ s.name }}</span>
              <span class="block truncate text-[12px] text-ink-3">{{ softwareName(s.game, s.software) }} {{ s.version }}<span class="md:hidden"> · {{ userOf(s.owner)?.name }}</span></span>
            </span>
          </span>
          <button class="truncate text-left text-[12.5px] text-ink-2 hover:text-ink max-md:hidden" @click.stop="go(`admin/users/${s.owner}`)">{{ userOf(s.owner)?.name }}</button>
          <span class="flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-2 max-md:hidden">
            <span class="truncate">{{ nodeOf(s.node)?.name }}</span>
            <Ico v-if="nodeOf(s.node)?.status === 'offline'" name="warning" class="shrink-0 text-[12px] text-bad" title="Node offline" />
          </span>
          <span class="flex items-center gap-2 text-[12.5px]"><StateIcon :tone="serverDot[s.status]" /><span :class="s.status === 'crashed' && 'text-bad'">{{ serverText[s.status] }}</span></span>
          <Usage class="max-md:hidden" :value="(s.memUsed / s.memory) * 100" :text="`${s.memUsed} / ${s.memory} GB`" :off="s.status !== 'running' && s.status !== 'starting'" />
          <span class="num text-right font-mono text-[12px] text-ink-2 max-md:hidden">{{ s.port }}</span>
          <span class="flex justify-end max-md:hidden" @click.stop><Menu :items="items(s)" /></span>
        </div>
        <template #foot>
          <span class="num pl-2 text-[12px] text-ink-3">{{ shown.length === servers.length ? `${servers.length} servers` : `${shown.length} of ${servers.length} servers` }} · {{ shown.reduce((a, s) => a + s.memory, 0) }} GB of memory</span>
        </template>
      </Panel>
    </Loaded>

    <Dialog v-if="moving" :title="moving.length === 1 ? `Move ${moving[0].name}?` : `Move ${moving.length} servers?`" body="Files are copied while the server runs, then it stops for about a minute to switch over. Ports change to the new node’s." :width="460" @close="moving = null">
      <label class="grid gap-1.5">
        <span class="text-[12.5px] font-medium text-ink-2">To</span>
        <Select v-model="target" class="h-9" :options="nodes.filter((n) => n.status === 'online').map((n) => ({ value: n.id, label: n.name, hint: `${n.memory - Math.round(n.mem)} GB memory, ${n.disk - n.diskUsed} GB disk free` }))" />
      </label>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="moving = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!target" @click="move"><Ico name="swap" class="text-[14px]" />Move</button>
      </template>
    </Dialog>

    <Dialog v-if="reinstalling" :title="reinstalling.length === 1 ? `Reinstall ${reinstalling[0].name}?` : `Reinstall ${reinstalling.length} servers?`" body="They stop and run their template’s install script again. Files stay, but anything the script downloads is replaced." @close="reinstalling = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="reinstalling = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="reinstall"><Ico name="restart" class="text-[14px]" />Reinstall</button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.srow {
  grid-template-columns: minmax(0, 1fr) auto;
}
@media (min-width: 768px) {
  .srow {
    grid-template-columns: var(--cols);
  }
}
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

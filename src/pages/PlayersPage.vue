<script setup lang="ts">
import Rows from '../components/skel/Rows.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import Ico from '../components/Ico.vue'
import PlayerFace from '../components/ui/PlayerFace.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Toggle from '../components/ui/Toggle.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import { actions, CORE } from '../lib/plugins/registry'
import { runAction } from '../lib/plugins/host'
import Modal from '../components/ui/Modal.vue'
import Empty from '../components/ui/Empty.vue'
import { toast } from '../lib/toast'
import { days } from '../lib/data'
import GamePlayers from '../components/admin/GamePlayers.vue'
import { current, currentId } from '../lib/app/data'
import { command, loadAll, meta, playersApi, run as liveRun, say as liveSay, stateFor } from '../lib/api/players'
import { filesApi } from '../lib/api/server'
import { usageRaw } from '../lib/api/usage'
import { message as textOf } from '../lib/api/client'
import { health, live, onBack } from '../lib/api/health'
import { can } from '../lib/api/settings'

const server = currentId.value

const admin = computed(() => ['rust', 'fivem', 'gmod'].includes(current().game))

type Row = { id?: string; name: string; first: number; last: number; hours: number; op: boolean; listed: boolean; banned?: string; online: boolean }
const st = computed(() => stateFor(server, current().game))
const info = computed(() => meta[server])
const ops = reactive(new Set<string>())
const listed = reactive(new Set<string>())
const whitelistOn = ref(false)
const flagKnown = ref(false)
const week = ref<{ day: string; peak: number }[]>([])

const listsErr = ref('')
async function loadLists(id: string) {
  listsErr.value = ''
  const r = await playersApi.lists(id).catch((e) => ((listsErr.value = textOf(e)), null))
  if (!r) return
  ops.clear()
  listed.clear()
  for (const x of r.ops) ops.add(x.name)
  for (const x of r.whitelist) listed.add(x.name)
}

async function loadWhitelistFlag(id: string) {
  const r = await filesApi.read(id, 'server.properties').catch(() => null)
  if (!r) return
  flagKnown.value = true
  whitelistOn.value = /^white-list\s*=\s*true\s*$/m.test(r.content)
}

const weekErr = ref('')
async function loadWeek(id: string) {
  weekErr.value = ''
  const r = await usageRaw(id, '7d').catch((e) => ((weekErr.value = textOf(e)), null))
  if (!r || !r.points.some((p) => p.players !== null)) return
  const out: { day: string; peak: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - i)
    const end = d.getTime() + 86_400_000
    const peak = Math.max(0, ...r.points.filter((p) => p.players !== null && new Date(p.t).getTime() >= d.getTime() && new Date(p.t).getTime() < end).map((p) => p.players ?? 0))
    out.push({ day: d.toLocaleDateString('en-GB', { weekday: 'short' }), peak })
  }
  week.value = out
}

const refresh = () => {
  if (admin.value) return
  const id = server
  loadAll(id, current().game)
  loadLists(id)
  loadWhitelistFlag(id)
  if (can('usage.read')) loadWeek(id)
}
onMounted(refresh)
onBack(refresh)
const timer = setInterval(() => document.visibilityState === 'visible' && !admin.value && loadAll(server, current().game), 30_000)
onBeforeUnmount(() => clearInterval(timer))
const lastSeen = (id: string) => {
  const t = info.value?.lastSeen[id]
  return t ? Math.max(0, Math.floor((Date.now() - new Date(t).getTime()) / 86_400_000)) : 0
}
const roster = computed<Row[]>(() => {
  const rows: Row[] = st.value.players.map((p) => {
    const ban = st.value.bans.find((b) => b.playerId === p.id || b.ident === p.name)
    return { id: p.id, name: p.name, first: p.first, last: lastSeen(p.id), hours: p.hours, op: ops.has(p.name), listed: listed.has(p.name), banned: info.value?.banned[p.id] ? (ban?.reason ?? 'Banned') : undefined, online: p.online }
  })
  for (const n of new Set([...ops, ...listed])) if (!rows.some((r) => r.name.toLowerCase() === n.toLowerCase())) rows.push({ name: n, first: 0, last: 0, hours: 0, op: ops.has(n), listed: listed.has(n), online: false })
  return rows
})
const gp = (p: Row) => st.value.players.find((x) => x.id === p.id)

const tab = ref<'all' | 'online' | 'ops' | 'listed' | 'banned'>('all')
const query = ref('')
const adding = ref('')
const message = ref('')
const sent = ref(false)

const isOnline = (p: Row) => p.online

const counts = computed(() => ({
  all: roster.value.length,
  online: roster.value.filter(isOnline).length,
  ops: roster.value.filter((p) => p.op).length,
  listed: roster.value.filter((p) => p.listed).length,
  banned: roster.value.filter((p) => p.banned).length,
}))

const shown = computed(() =>
  roster.value
    .filter((p) => {
      if (tab.value === 'online') return isOnline(p)
      if (tab.value === 'ops') return p.op
      if (tab.value === 'listed') return p.listed
      if (tab.value === 'banned') return !!p.banned
      return true
    })
    .filter((p) => !query.value || p.name.toLowerCase().includes(query.value.toLowerCase()))
    .sort((a, b) => Number(isOnline(b)) - Number(isOnline(a)) || b.hours - a.hours),
)

const maxHours = computed(() => Math.max(1, ...roster.value.map((p) => p.hours)))
const whitelist = computed({
  get: () => whitelistOn.value,
  set: (v: boolean) => {
    const was = whitelistOn.value
    whitelistOn.value = v
    command(server, `whitelist ${v ? 'on' : 'off'}`).then((ok) => ok || (whitelistOn.value = was))
  },
})

const weekMax = computed(() => Math.max(1, ...week.value.map((d) => d.peak)))

async function op(p: Row) {
  const on = !ops.has(p.name)
  if (!(await command(server, `${on ? 'op' : 'deop'} ${p.name}`))) return
  if (on) ops.add(p.name)
  else ops.delete(p.name)
  toast({ title: on ? `${p.name} is an operator` : `${p.name} is no longer an operator` })
}

const banning = ref<Row | null>(null)
const reason = ref('')
const length = ref<'1d' | '7d' | '30d' | 'forever'>('forever')
const lengths = { '1d': '1 day', '7d': '7 days', '30d': '30 days', forever: 'Forever' }
const minutes = { '1d': 1440, '7d': 10080, '30d': 43200, forever: 0 }

function ban(p: Row) {
  const g = gp(p)
  if (p.banned && g) return void liveRun(st.value, 'unban', g)
  banning.value = p
  reason.value = ''
  length.value = 'forever'
}

const banBusy = ref(false)
async function confirmBan() {
  const p = banning.value
  if (!p || banBusy.value) return
  const why = reason.value.trim() || 'Banned by an operator'
  const g = gp(p)
  banBusy.value = true
  const ok = g ? await liveRun(st.value, 'ban', g, { reason: why, duration: minutes[length.value] }) : await command(server, `ban ${p.name} ${why}`)
  banBusy.value = false
  if (ok) banning.value = null
}

function kick(p: Row) {
  const g = gp(p)
  if (g) void liveRun(st.value, 'kick', g, {})
}

async function list(p: Row) {
  const on = !p.listed
  if (!(await command(server, `whitelist ${on ? 'add' : 'remove'} ${p.name}`))) return
  if (on) listed.add(p.name)
  else listed.delete(p.name)
}

function copyUuid(p: Row) {
  const id = (p.id && gp(p)?.ids.find((i) => i.label === 'UUID')?.value) || ''
  if (id) navigator.clipboard?.writeText(id).catch(() => {})
  toast({ title: id ? 'UUID copied' : 'No UUID known yet' })
}

const commands = computed(() => live() && can('console.send'))
function items(p: Row): MenuItem[] {
  const core: Record<string, MenuItem | null> = {
    op: !commands.value ? null : { label: p.op ? 'Remove operator' : 'Make operator', icon: 'crown', run: () => void op(p) },
    whitelist: !commands.value ? null : { label: p.listed ? 'Take off whitelist' : 'Add to whitelist', icon: 'check', run: () => void list(p) },
    uuid: { label: 'Copy UUID', icon: 'copy', run: () => copyUuid(p) },
    kick: isOnline(p) && can('players.kick') ? { label: 'Kick', icon: 'logout', run: () => kick(p) } : null,
    ban: !can('players.ban') ? null : { label: p.banned ? 'Unban' : 'Ban…', icon: 'ban', danger: !p.banned, run: () => ban(p) },
  }
  const ctx = { player: { name: p.name, id: p.id ?? null, online: isOnline(p) } }
  const out: MenuItem[] = []
  for (const a of actions.list((e) => e.where === 'player.menu')) {
    const m = a.owner === CORE ? core[a.id] : { label: a.label, icon: a.icon ?? 'plugins', danger: a.danger, run: () => runAction(a, ctx) }
    if (!m) continue
    if (a.sep && out.length) out.push({ sep: true, label: '' })
    out.push(m)
  }
  return out
}

async function add() {
  const n = adding.value.trim()
  if (!n) return
  if (!(await command(server, `whitelist add ${n}`))) return
  listed.add(n)
  adding.value = ''
  toast({ title: `Added ${n} to the whitelist` })
}

async function say() {
  if (!message.value.trim()) return
  if (!(await liveSay(server, message.value.trim()))) return
  message.value = ''
  sent.value = true
  setTimeout(() => (sent.value = false), 1400)
}
</script>

<template>
  <GamePlayers v-if="admin" />
  <div v-else class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
    <Panel flush>
      <p v-if="info?.error" class="flex items-start gap-2 border-b border-line px-4 py-2.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />{{ info.error }}</p>
      <p v-else-if="info && info.loaded && !info.reachable" class="flex items-start gap-2 border-b border-line px-4 py-2.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="info" class="mt-px shrink-0 text-[14px] text-warn" />{{ live() ? 'The game did not answer, so nobody shows as online.' : 'The server is not running, so nobody is online.' }}</p>
      <template #head>
        <Seg
          v-model="tab"
          :options="[
            { id: 'all', label: 'Everyone', count: counts.all },
            { id: 'online', label: 'Online', count: counts.online },
            { id: 'ops', label: 'Operators', count: counts.ops },
            { id: 'listed', label: 'Whitelist', count: counts.listed },
            { id: 'banned', label: 'Banned', count: counts.banned },
          ]"
        />
      </template>
      <template #actions>
        <label class="field field-wrap w-48 text-ink-2">
          <Ico name="search" class="text-[14px]" />
          <input v-model="query" placeholder="Find a player" class="text-ink placeholder:text-ink-2" />
        </label>
      </template>

      <div class="hidden items-center border-b border-line px-4 py-2 text-[12px] text-ink-2 md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_150px_110px_44px]">
        <span>Player</span>
        <span>Status</span>
        <span>Playtime</span>
        <span>First joined</span>
        <span />
      </div>
      <Loaded :until="!!info?.loaded">
        <template #skeleton><Rows :n="6" /></template>
      <TransitionGroup name="row" tag="div" class="relative divide-y divide-line">
        <div v-for="p in shown" :key="p.name" class="group grid items-center px-4 py-2.5 text-[13px] grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_150px_110px_44px]">
          <span class="flex min-w-0 items-center gap-3">
            <PlayerFace :name="p.name" :size="30" :class="p.banned && 'opacity-40'" />
            <span class="min-w-0">
              <span class="flex items-center gap-1.5 font-medium">
                <span class="truncate">{{ p.name }}</span>
                <Ico v-if="p.op" name="crown" class="text-[13px] text-warn" title="Operator" />
              </span>
              <span v-if="p.banned" class="block truncate text-[12px] text-bad">{{ p.banned }}</span>
              <span v-else-if="!p.listed && whitelist" class="block text-[12px] text-ink-2">Not on the whitelist</span>
              <span class="block text-[12px] text-ink-2 md:hidden">{{ isOnline(p) ? 'Online now' : p.id ? `Seen ${days(p.last)}` : 'Has not joined yet' }}</span>
            </span>
          </span>
          <span class="hidden items-center gap-2 text-ink-2 md:flex">
            <span class="size-1.5 rounded-full" :class="isOnline(p) ? 'bg-good' : 'bg-edge'" />
            {{ isOnline(p) ? 'Online now' : p.id ? `Seen ${days(p.last)}` : 'Has not joined yet' }}
          </span>
          <span class="hidden items-center gap-2.5 pr-4 md:flex">
            <span class="well-fill h-1 flex-1 overflow-hidden rounded-full"><span class="block h-full rounded-full bg-accent" :style="{ width: `${(p.hours / maxHours) * 100}%` }" /></span>
            <span class="num w-10 text-right text-[12.5px] text-ink-2">{{ p.hours }}h</span>
          </span>
          <span class="num hidden text-ink-2 md:block">{{ p.id ? days(p.first) : '' }}</span>
          <span class="flex justify-end">
            <Menu :items="items(p)" />
          </span>
        </div>
      </TransitionGroup>
      <Empty v-if="!shown.length" :title="query ? `Nobody called “${query}”` : tab === 'banned' ? 'Nobody is banned' : 'Nobody here yet'" :body="query ? 'Check the spelling, or look in Everyone.' : 'Players show up once they have joined.'" />
      </Loaded>
    </Panel>

    <div class="flex flex-col gap-4">
      <Panel title="Whitelist" flush>
        <template #actions><Toggle v-model="whitelist" :disabled="!commands || !flagKnown" aria-label="Whitelist" /></template>
        <div class="divide-y divide-line">
          <div class="p-4">
            <p class="text-[12.5px] leading-[18px] text-ink-2">{{ !flagKnown ? 'The panel could not read whether it is on.' : whitelist ? 'Only players on the list can join.' : 'Anyone with the address can join.' }}{{ live() ? '' : ' Start the server to change it.' }}</p>
            <p v-if="listsErr" class="mt-1.5 text-[12.5px] leading-[18px]" role="alert">{{ listsErr }}</p>
            <form class="mt-3 flex gap-2" @submit.prevent="add">
              <input
                v-model="adding"
                :disabled="!commands"
                placeholder="Minecraft username"
                aria-label="Minecraft username"
                spellcheck="false"
                class="field min-w-0 flex-1"
              />
              <button class="btn btn-quiet h-8" :disabled="!adding.trim() || !commands">Add</button>
            </form>
          </div>
          <div class="p-4">
            <div class="text-[13px] font-medium">Say to everyone</div>
            <form class="mt-2 flex gap-2" @submit.prevent="say">
              <input
                v-model="message"
                :disabled="!live() || !can('players.message')"
                :placeholder="!live() ? 'The server is not running' : health.players ? `${health.players} ${health.players === 1 ? 'player' : 'players'} will see this` : 'Say something in chat'"
                aria-label="Say to everyone"
                class="field min-w-0 flex-1"
              />
              <button class="btn btn-primary h-8" :disabled="!message.trim() || !live() || !can('players.message')">{{ sent ? 'Sent' : 'Send' }}</button>
            </form>
          </div>
        </div>
      </Panel>

      <Panel title="Peak players this week" flush>
        <div class="px-4 pb-3 pt-4">
          <div v-if="week.length" class="flex h-[96px] items-end gap-2">
            <div v-for="(d, i) in week" :key="i" class="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span class="num text-[11px] text-ink-2">{{ d.peak }}</span>
              <span class="w-full rounded-t-[calc(var(--r-sm)-1px)]" :class="i === week.length - 1 ? 'bg-accent' : 'bg-accent/35'" :style="{ height: `${Math.max(2, (d.peak / weekMax) * 70)}%` }" />
            </div>
          </div>
          <div class="mt-2 flex gap-2 text-[11.5px] text-ink-2">
            <span v-for="d in week" :key="d.day" class="flex-1 text-center">{{ d.day }}</span>
          </div>
          <p v-if="!week.length" class="text-[12.5px] text-ink-2">{{ weekErr || 'No player counts recorded yet.' }}</p>
        </div>
      </Panel>
    </div>

    <Modal v-if="banning" :title="`Ban ${banning.name}?`" :body="isOnline(banning) ? 'They are online now and will be kicked straight away.' : 'They won\'t be able to join until the ban ends.'" @close="banning = null">
      <div class="flex items-center gap-3 rounded-[var(--r-inner)] px-3 py-2.5 shadow-[0_0_0_1px_var(--color-line)]">
        <PlayerFace :name="banning.name" :size="32" />
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">{{ banning.name }}</span>
          <span class="num block text-[12px] text-ink-2">{{ banning.hours }}h played · joined {{ days(banning.first) }}</span>
        </span>
      </div>
      <label class="mt-4 block text-[13px] font-medium">Reason</label>
      <input v-model="reason" placeholder="They'll see this when they try to join" class="field mt-1.5 w-full" @keydown.enter="confirmBan" />
      <div class="mt-4 text-[13px] font-medium">How long</div>
      <p v-if="!gp(banning)" class="mt-1.5 text-[12.5px] leading-[18px] text-ink-2">They never joined, so the ban stays until you lift it.</p>
      <Seg v-else v-model="length" size="md" class="mt-1.5" :options="(Object.keys(lengths) as (keyof typeof lengths)[]).map((k) => ({ id: k, label: lengths[k] }))" />
      <template #foot>
        <button class="btn btn-quiet h-8" @click="banning = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="banBusy" @click="confirmBan"><Ico name="ban" class="text-[14px]" />Ban {{ banning.name }}</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 0.2s,
    transform 0.3s var(--ease-out-soft);
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
}
.row-leave-active {
  position: absolute;
  inset-inline: 0;
}
</style>

<script setup lang="ts">
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../components/Ico.vue'
import Head from '../components/ui/Head.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Toggle from '../components/ui/Toggle.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Empty from '../components/ui/Empty.vue'
import { toast } from '../lib/toast'
import { days, players, type Player } from '../lib/data'
import { properties } from '../lib/data'
import { send, state } from '../lib/mock'
import GamePlayers from '../components/admin/GamePlayers.vue'
import { current } from '../lib/app/data'
import { live } from '../lib/api/client'
import { command, loadAll, meta, run as liveRun, say as liveSay, stateFor } from '../lib/api/players'

const admin = computed(() => ['rust', 'fivem', 'gmod'].includes(current().game))

type Row = Player & { id?: string; online?: boolean }
const st = computed(() => stateFor(current().id, current().game))
const info = computed(() => (live ? meta[current().id] : undefined))
const ops = reactive(new Set<string>())
const listed = reactive(new Set<string>())
const refresh = () => live && !admin.value && loadAll(current().id, current().game)
onMounted(refresh)
watch(() => current().id, refresh)
const lastSeen = (id: string) => {
  const t = info.value?.lastSeen[id]
  return t ? Math.max(0, Math.floor((Date.now() - new Date(t).getTime()) / 86_400_000)) : 0
}
const liveRows = computed<Row[]>(() =>
  st.value.players.map((p) => {
    const ban = st.value.bans.find((b) => b.playerId === p.id || b.ident === p.name)
    return { id: p.id, name: p.name, first: p.first, last: lastSeen(p.id), hours: p.hours, op: ops.has(p.name), listed: listed.has(p.name), banned: info.value?.banned[p.id] ? (ban?.reason ?? 'Banned') : undefined, online: p.online }
  }),
)
const roster = computed<Row[]>(() => (live ? liveRows.value : players))
const gp = (p: Row) => st.value.players.find((x) => x.id === p.id)

const tab = ref<'all' | 'online' | 'ops' | 'listed' | 'banned'>('all')
const query = ref('')
const adding = ref('')
const message = ref('')
const sent = ref(false)

const isOnline = (p: Row) => (live ? !!p.online : state.online.includes(p.name))
const onlineCount = computed(() => (live ? roster.value.filter(isOnline).length : state.online.length))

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
  get: () => properties.find((p) => p.key === 'white-list')?.value === 'true',
  set: (v: boolean) => {
    const p = properties.find((x) => x.key === 'white-list')
    if (p) p.value = String(v)
    if (live) command(current().id, `whitelist ${v ? 'on' : 'off'}`)
  },
})

const week = [6, 9, 7, 11, 8, 14, 12]
const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

async function op(p: Row) {
  if (live) {
    const on = !ops.has(p.name)
    if (!(await command(current().id, `${on ? 'op' : 'deop'} ${p.name}`))) return
    if (on) ops.add(p.name)
    else ops.delete(p.name)
    toast({ title: on ? `${p.name} is an operator` : `${p.name} is no longer an operator` })
    return
  }
  p.op = !p.op
  send(`${p.op ? 'op' : 'deop'} ${p.name}`)
  toast({ title: p.op ? `${p.name} is an operator` : `${p.name} is no longer an operator` })
}

const banning = ref<Row | null>(null)
const reason = ref('')
const length = ref<'1d' | '7d' | '30d' | 'forever'>('forever')
const lengths = { '1d': '1 day', '7d': '7 days', '30d': '30 days', forever: 'Forever' }
const minutes = { '1d': 1440, '7d': 10080, '30d': 43200, forever: 0 }

function ban(p: Row) {
  const g = gp(p)
  if (live && p.banned && g) return void liveRun(st.value, 'unban', g)
  if (p.banned) {
    p.banned = undefined
    send(`pardon ${p.name}`)
    toast({ title: `Unbanned ${p.name}`, body: 'They can join again.' })
    return
  }
  banning.value = p
  reason.value = ''
  length.value = 'forever'
}

const banBusy = ref(false)
async function confirmBan() {
  const p = banning.value
  if (!p) return
  const why = reason.value.trim() || 'Banned by an operator'
  const g = gp(p)
  if (live && g) {
    if (banBusy.value) return
    banBusy.value = true
    const ok = await liveRun(st.value, 'ban', g, { reason: why, duration: minutes[length.value] })
    banBusy.value = false
    if (ok) banning.value = null
    return
  }
  p.banned = length.value === 'forever' ? why : `${why} · ${lengths[length.value].toLowerCase()}`
  state.online = state.online.filter((n) => n !== p.name)
  send(`ban ${p.name} ${why}`)
  banning.value = null
  toast({ title: `Banned ${p.name}`, body: lengths[length.value], tone: 'info', action: { label: 'Undo', run: () => ((p.banned = undefined), send(`pardon ${p.name}`)) } })
}

function kick(p: Row) {
  const g = gp(p)
  if (live && g) return void liveRun(st.value, 'kick', g, {})
  state.online = state.online.filter((n) => n !== p.name)
  send(`kick ${p.name}`)
  toast({ title: `Kicked ${p.name}`, tone: 'info' })
}

async function list(p: Row) {
  const on = !p.listed
  if (live) {
    if (!(await command(current().id, `whitelist ${on ? 'add' : 'remove'} ${p.name}`))) return
    if (on) listed.add(p.name)
    else listed.delete(p.name)
    return
  }
  p.listed = on
  send(`whitelist ${on ? 'add' : 'remove'} ${p.name}`)
}

function copyUuid(p: Row) {
  const id = gp(p)?.ids.find((i) => i.label === 'UUID')?.value
  if (live && id) navigator.clipboard?.writeText(id).catch(() => {})
  toast({ title: live && !id ? 'No UUID known yet' : 'UUID copied' })
}

function items(p: Row): MenuItem[] {
  return [
    { label: p.op ? 'Remove operator' : 'Make operator', icon: 'crown', run: () => void op(p) },
    { label: p.listed ? 'Take off whitelist' : 'Add to whitelist', icon: 'check', run: () => void list(p) },
    { label: 'Copy UUID', icon: 'copy', run: () => copyUuid(p) },
    ...(isOnline(p) ? [{ label: 'Kick', icon: 'logout' as const, run: () => kick(p) }] : []),
    { sep: true, label: '' },
    { label: p.banned ? 'Unban' : 'Ban…', icon: 'ban', danger: !p.banned, run: () => ban(p) },
  ]
}

async function add() {
  const n = adding.value.trim()
  if (!n) return
  if (live) {
    if (!(await command(current().id, `whitelist add ${n}`))) return
    listed.add(n)
    adding.value = ''
    toast({ title: `Added ${n} to the whitelist` })
    return
  }
  const found = players.find((p) => p.name.toLowerCase() === n.toLowerCase())
  if (found) found.listed = true
  else players.push({ name: n, first: 0, last: 0, hours: 0, listed: true })
  send(`whitelist add ${n}`)
  adding.value = ''
}

async function say() {
  if (!message.value.trim()) return
  if (live) {
    if (!(await liveSay(current().id, message.value.trim(), ''))) return
    message.value = ''
    sent.value = true
    setTimeout(() => (sent.value = false), 1400)
    return
  }
  send(`say ${message.value}`)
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
      <p v-else-if="info && info.loaded && !info.reachable" class="flex items-start gap-2 border-b border-line px-4 py-2.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="info" class="mt-px shrink-0 text-[14px] text-warn" />The node is not answering, so nobody shows as online.</p>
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
        <label class="field field-wrap w-48 text-ink-3">
          <Ico name="search" class="text-[14px]" />
          <input v-model="query" placeholder="Find a player" class="text-ink placeholder:text-ink-3" />
        </label>
      </template>

      <div class="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_150px_110px_120px] items-center border-b border-line px-4 py-2 text-[12px] text-ink-3">
        <span>Player</span>
        <span>Status</span>
        <span>Playtime</span>
        <span>First joined</span>
        <span />
      </div>
      <Loaded id="srv-players">
        <template #skeleton>
          <div class="divide-y divide-line">
            <div v-for="(p, i) in shown" :key="p.name" class="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_150px_110px_120px] items-center px-4 py-2.5 text-[13px]">
              <span class="flex min-w-0 items-center gap-3">
                <Bone class="size-[30px] shrink-0" />
                <span class="min-w-0 flex-1">
                  <Line :style="{ width: `${40 + ((i * 29) % 35)}%` }" />
                  <Line v-if="p.banned || (!p.listed && whitelist)" class="w-1/2 text-[12px]" />
                </span>
              </span>
              <Line class="w-24" />
              <span class="flex items-center gap-2.5 pr-4">
                <Bone class="h-1 flex-1" />
                <Line class="w-10 text-[12.5px]" />
              </span>
              <Line class="w-16" />
              <span />
            </div>
          </div>
        </template>
      <TransitionGroup name="row" tag="div" class="relative divide-y divide-line">
        <div v-for="p in shown" :key="p.name" class="group grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_150px_110px_120px] items-center px-4 py-2.5 text-[13px]">
          <span class="flex min-w-0 items-center gap-3">
            <Head :name="p.name" :size="30" :class="p.banned && 'opacity-40'" />
            <span class="min-w-0">
              <span class="flex items-center gap-1.5 font-medium">
                <span class="truncate">{{ p.name }}</span>
                <Ico v-if="p.op" name="crown" class="text-[13px] text-warn" title="Operator" />
              </span>
              <span v-if="p.banned" class="block truncate text-[12px] text-bad">{{ p.banned }}</span>
              <span v-else-if="!p.listed && whitelist && !live" class="block text-[12px] text-ink-3">Not on the whitelist</span>
            </span>
          </span>
          <span class="flex items-center gap-2 text-ink-2">
            <span class="size-1.5 rounded-full" :class="isOnline(p) ? 'bg-good' : 'bg-edge'" />
            {{ isOnline(p) ? 'Online now' : `Seen ${days(p.last)}` }}
          </span>
          <span class="flex items-center gap-2.5 pr-4">
            <span class="well-fill h-1 flex-1 overflow-hidden rounded-full"><span class="block h-full rounded-full bg-accent" :style="{ width: `${(p.hours / maxHours) * 100}%` }" /></span>
            <span class="num w-10 text-right text-[12.5px] text-ink-2">{{ p.hours }}h</span>
          </span>
          <span class="num text-ink-3">{{ days(p.first) }}</span>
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
        <template #actions><Toggle v-model="whitelist" /></template>
        <div class="divide-y divide-line">
          <div class="p-4">
            <p class="text-[12.5px] leading-[18px] text-ink-2">{{ whitelist ? 'Only players on the list can join.' : 'Anyone with the address can join.' }}</p>
            <form class="mt-3 flex gap-2" @submit.prevent="add">
              <input
                v-model="adding"
                placeholder="Minecraft username"
                class="field flex-1"
              />
              <button class="btn btn-quiet h-8" :disabled="!adding.trim()">Add</button>
            </form>
          </div>
          <div class="p-4">
            <div class="text-[13px] font-medium">Say to everyone</div>
            <form class="mt-2 flex gap-2" @submit.prevent="say">
              <input
                v-model="message"
                :placeholder="onlineCount ? `${onlineCount} players will see this` : 'Nobody is online'"
                class="field flex-1"
              />
              <button class="btn btn-primary h-8" :disabled="!message.trim()">{{ sent ? 'Sent' : 'Send' }}</button>
            </form>
          </div>
        </div>
      </Panel>

      <Panel title="Peak players this week" flush>
        <Loaded id="srv-players-week">
          <template #skeleton>
            <div class="px-4 pb-3 pt-4">
              <div class="flex h-[96px] items-end gap-2">
                <Bone v-for="(v, i) in week" :key="i" class="w-full flex-1" :style="{ height: `${30 + ((i * 41) % 55)}%` }" />
              </div>
              <div class="mt-2 flex gap-2 text-[11.5px] text-ink-3">
                <span v-for="d in weekDays" :key="d" class="flex-1 text-center">{{ d }}</span>
              </div>
            </div>
          </template>
        <div class="px-4 pb-3 pt-4">
          <div class="flex h-[96px] items-end gap-2">
            <div v-for="(v, i) in week" :key="i" class="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span class="num text-[11px] text-ink-3">{{ v }}</span>
              <span class="w-full rounded-t-[calc(var(--r-sm)-1px)]" :class="i === week.length - 1 ? 'bg-accent' : 'bg-accent/35'" :style="{ height: `${(v / 14) * 70}%` }" />
            </div>
          </div>
          <div class="mt-2 flex gap-2 text-[11.5px] text-ink-3">
            <span v-for="d in weekDays" :key="d" class="flex-1 text-center">{{ d }}</span>
          </div>
        </div>
        </Loaded>
      </Panel>
    </div>

    <Modal v-if="banning" :title="`Ban ${banning.name}?`" :body="isOnline(banning) ? 'They are online now and will be kicked straight away.' : 'They won\'t be able to join until the ban ends.'" @close="banning = null">
      <div class="flex items-center gap-3 rounded-[var(--r-inner)] px-3 py-2.5 shadow-[0_0_0_1px_var(--color-line)]">
        <Head :name="banning.name" :size="32" />
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">{{ banning.name }}</span>
          <span class="num block text-[12px] text-ink-3">{{ banning.hours }}h played · joined {{ days(banning.first) }}</span>
        </span>
      </div>
      <label class="mt-4 block text-[13px] font-medium">Reason</label>
      <input v-model="reason" placeholder="They'll see this when they try to join" class="field mt-1.5 w-full" @keydown.enter="confirmBan" />
      <div class="mt-4 text-[13px] font-medium">How long</div>
      <Seg v-model="length" size="md" class="mt-1.5" :options="(Object.keys(lengths) as (keyof typeof lengths)[]).map((k) => ({ id: k, label: lengths[k] }))" />
      <template #foot>
        <button class="btn btn-quiet h-8" @click="banning = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[0_1px_2px_rgb(0_0_0/0.15)]" :disabled="banBusy" @click="confirmBan"><Ico name="ban" class="text-[14px]" />Ban {{ banning.name }}</button>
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

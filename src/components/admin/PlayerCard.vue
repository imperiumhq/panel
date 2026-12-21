<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../Ico.vue'
import Head from '../ui/Head.vue'
import Menu, { type MenuItem } from '../ui/Menu.vue'
import Pix from '../ui/Pix.vue'
import Select from '../ui/Select.vue'
import Toggle from '../ui/Toggle.vue'
import ActionModal from './ActionModal.vue'
import { actionsFor, actionIcon, grid, mapSize, playtime, since, verbs, worldPos, type ActionDef, type AdminState, type GPlayer, type McWorld, type PNote } from '../../lib/gameadmin'
import { can } from '../../lib/api/settings'
import { addNote, isBanned, loadDetail, meta, removeNote, run, serverFor, setWatched } from '../../lib/api/players'

const props = defineProps<{ state: AdminState; player: GPlayer; point?: { u: number; v: number } | null; world?: McWorld; closable?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const needs: Partial<Record<string, string>> = { message: 'players.message', warn: 'players.message', mute: 'players.message', unmute: 'players.message', teleport: 'map.teleport', kick: 'players.kick', ban: 'players.ban', unban: 'players.ban' }
const acts = computed(() => actionsFor(props.state.game).filter((a) => can(needs[a.id] ?? 'players.in-game')))
const quick = computed(() => acts.value.filter((a) => ['message', 'kick', 'ban'].includes(a.id)))
const open = ref<ActionDef | null>(null)
const banned = computed(() => isBanned(props.state, props.player))
onMounted(() => loadDetail(serverFor(props.state), props.state, props.player))
const lastSeen = computed(() => {
  const t = meta[serverFor(props.state)]?.lastSeen[props.player.id]
  return t ? since(new Date(t).getTime()) : 'Unknown'
})

function start(a: ActionDef) {
  const p = props.player
  if (a.id === 'ban' && banned.value) return run(props.state, 'unban', p)
  if (a.id === 'mute' && p.muted) return run(props.state, 'unmute', p)
  if (a.id === 'freeze' && p.frozen) return run(props.state, 'unfreeze', p)
  if (!a.fields.length && !a.danger) return run(props.state, a.id, p)
  open.value = a
}

const more = computed<MenuItem[]>(() => {
  const out: MenuItem[] = []
  let last = ''
  for (const a of acts.value) {
    if (quick.value.includes(a)) continue
    if (last && a.group !== last) out.push({ sep: true, label: '' })
    last = a.group
    const label = a.id === 'mute' && props.player.muted ? 'Unmute' : a.id === 'freeze' && props.player.frozen ? 'Unfreeze' : a.fields.length || a.danger ? `${a.label}…` : a.label
    out.push({ label, icon: a.icon, danger: a.danger, run: () => start(a) })
  }
  return out
})

const copied = ref('')
function copy(v: string) {
  copied.value = v
  navigator.clipboard?.writeText(v).catch(() => (copied.value = ''))
  setTimeout(() => copied.value === v && (copied.value = ''), 1400)
}

const pos = computed(() => worldPos(props.state.game, props.player.u, props.player.v, mapSize(props.state)))
const facts = computed(() => {
  const p = props.player
  const out: [string, string][] = [
    ['Playtime', `${p.hours}h`],
    [p.online ? 'This session' : 'Last seen', p.online ? playtime(p.session) : lastSeen.value],
    ['First joined', p.first ? `${p.first} days ago` : 'Today'],
    ['Warnings', String(p.warnings)],
  ]
  if (p.job) out.push(['Job', p.job])
  if (p.team) out.push(['Team', p.team])
  if (p.held && p.online) out.push(['Holding', p.held])
  if (p.online && p.placed) out.push(['Position', props.state.game === 'rust' ? `${grid(p.u, p.v, mapSize(props.state))} · ${pos.value.x}, ${pos.value.z}` : `${pos.value.x}, ${pos.value.z}`])
  return out
})

const notes = computed(() => props.state.notes.filter((n) => n.playerId === props.player.id))
const history = computed(() => props.state.log.filter((l) => l.playerId === props.player.id && l.action !== 'note').slice(0, 6))
const kind = ref<PNote['kind']>('note')
const body = ref('')
function note() {
  if (!body.value.trim()) return
  addNote(props.state, props.player, kind.value, body.value.trim())
  body.value = ''
}
const kindLabel = { note: 'Note', warning: 'Warning', watch: 'Watch' }
const kindIcon = { note: 'edit', warning: 'warning', watch: 'eye' } as const

const watched = computed({
  get: () => !!props.player.watched,
  set: (v: boolean) => void setWatched(props.state, props.player, v),
})
</script>

<template>
  <section class="sheet flow-root min-w-0 p-1.5">
    <header class="flex items-center gap-3 py-2 pl-3 pr-1.5">
      <Head v-if="state.game === 'minecraft'" :name="player.name" :size="34" />
      <Pix v-else :seed="player.name" :size="34" />
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 text-[14px] font-semibold tracking-[-0.015em]">
          <span class="truncate">{{ player.name }}</span>
          <Ico v-if="player.admin" name="shield" class="shrink-0 text-[13px] text-accent" title="Admin" />
        </div>
        <div class="flex items-center gap-1.5 text-[12.5px] text-ink-2">
          <span class="size-1.5 rounded-full" :class="player.online ? 'bg-good' : 'bg-edge'" />
          <template v-if="player.online">Online · <span class="num">{{ player.ping }} ms</span></template>
          <template v-else>{{ banned ? 'Banned' : 'Offline' }}</template>
          <template v-if="player.muted"> · muted</template>
          <template v-if="player.frozen"> · frozen</template>
        </div>
      </div>
      <button v-if="closable" class="icon-btn" title="Close" @click="emit('close')"><Ico name="close" class="text-[15px]" /></button>
    </header>

    <div class="inset divide-y divide-line">
      <div class="flex flex-wrap items-center gap-1.5 px-3 py-3">
        <button v-for="a in quick" :key="a.id" class="btn btn-quiet h-8" :class="a.danger && !(a.id === 'ban' && banned) && 'text-bad'" :disabled="a.id !== 'ban' && !player.online" @click="start(a)">
          <Ico :name="a.id === 'ban' && banned ? 'check' : a.icon" class="text-[14px]" />{{ a.id === 'ban' && banned ? 'Unban' : a.label }}
        </button>
        <Menu :items="more" :width="214" class="ml-auto">
          <template #default="{ toggle, open: o }">
            <button class="btn btn-quiet h-8" :disabled="!player.online" :aria-expanded="o" @click.stop="toggle">More<Ico name="down" class="text-[13px]" /></button>
          </template>
        </Menu>
      </div>

      <dl class="grid grid-cols-2 gap-x-4 gap-y-2.5 px-4 py-3.5 text-[12.5px]">
        <div v-for="[k, v] in facts" :key="k" class="min-w-0" :class="k === 'Position' && 'col-span-2'">
          <dt class="text-ink-2">{{ k }}</dt>
          <dd class="num truncate font-medium text-ink">{{ v }}</dd>
        </div>
      </dl>

      <div class="px-4 py-3">
        <div v-for="i in player.ids" :key="i.value" class="flex items-center gap-3 py-1 text-[12.5px]">
          <span class="w-[72px] shrink-0 text-ink-2">{{ i.label }}</span>
          <button class="copyable flex min-w-0 flex-1 items-center gap-1.5 text-left font-mono text-[12px]" :title="`Copy ${i.label}`" @click="copy(i.value)">
            <span class="truncate">{{ i.value }}</span>
            <Ico :name="copied === i.value ? 'check' : 'copy'" class="shrink-0 text-[12px]" :class="copied === i.value ? 'text-good' : 'text-ink-3'" />
          </button>
        </div>
        <div v-if="player.ip" class="flex items-center gap-3 py-1 text-[12.5px]">
          <span class="w-[72px] shrink-0 text-ink-2">IP</span>
          <button class="copyable flex min-w-0 items-center gap-1.5 font-mono text-[12px]" title="Copy IP" @click="copy(player.ip)">
            <span class="truncate">{{ player.ip }}</span>
            <Ico :name="copied === player.ip ? 'check' : 'copy'" class="shrink-0 text-[12px]" :class="copied === player.ip ? 'text-good' : 'text-ink-3'" />
          </button>
        </div>
      </div>

      <label class="flex cursor-pointer items-center gap-3 px-4 py-3">
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">Watch this player</span>
          <span class="block text-[12.5px] text-ink-2">Staff see a marker next to their name.</span>
        </span>
        <Toggle v-model="watched" />
      </label>

      <div class="px-4 py-3.5">
        <div class="text-[13px] font-medium">Notes</div>
        <form class="mt-2 flex gap-2" @submit.prevent="note">
          <Select v-model="kind" class="w-[110px] shrink-0" :options="[{ value: 'note', label: 'Note', icon: 'edit' }, { value: 'warning', label: 'Warning', icon: 'warning' }, { value: 'watch', label: 'Watch', icon: 'eye' }]" />
          <input v-model="body" class="field min-w-0 flex-1" placeholder="Only staff see this" />
          <button class="btn btn-quiet h-8 shrink-0" :disabled="!body.trim()">Add</button>
        </form>
        <p v-if="!notes.length" class="mt-3 text-[12.5px] text-ink-2">No notes yet.</p>
        <ul v-else class="mt-3 grid gap-2.5">
          <li v-for="n in notes" :key="n.id" class="group flex items-start gap-2.5 text-[12.5px]">
            <Ico :name="kindIcon[n.kind]" class="mt-0.5 shrink-0 text-[13px]" :class="n.kind === 'warning' ? 'text-warn' : n.kind === 'watch' ? 'text-accent' : 'text-ink-2'" />
            <span class="min-w-0 flex-1">
              <span class="block text-ink">{{ n.body }}</span>
              <span class="block text-[12px] text-ink-2">{{ kindLabel[n.kind] }} by {{ n.by }} · {{ since(n.at) }}</span>
            </span>
            <button class="icon-btn -mr-1 -mt-1 size-6" title="Remove note" @click="removeNote(state, player, n)"><Ico name="trash" class="text-[13px]" /></button>
          </li>
        </ul>
      </div>

      <div class="px-4 py-3.5">
        <div class="text-[13px] font-medium">History</div>
        <p v-if="!history.length" class="mt-2 text-[12.5px] text-ink-2">A clean record.</p>
        <ul v-else class="mt-2 grid gap-2">
          <li v-for="h in history" :key="h.id" class="flex items-start gap-2.5 text-[12.5px]">
            <Ico :name="actionIcon[h.action]" class="mt-0.5 shrink-0 text-[13px]" :class="h.action === 'ban' || h.action === 'kick' ? 'text-bad' : 'text-ink-2'" />
            <span class="min-w-0 flex-1">
              <span class="block text-ink">{{ h.by }} {{ verbs[h.action] }} them<template v-if="h.detail && h.action !== 'message'"> · {{ h.detail }}</template></span>
              <span class="block text-[12px] text-ink-2">{{ h.reason ? `${h.reason} · ` : '' }}{{ since(h.at) }}</span>
            </span>
          </li>
        </ul>
      </div>
    </div>

    <ActionModal v-if="open" :state="state" :player="player" :action="open" :point="point" :world="world" @close="open = null" />
  </section>
</template>

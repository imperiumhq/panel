<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Ico from '../Ico.vue'
import Empty from '../ui/Empty.vue'
import Menu, { type MenuItem } from '../ui/Menu.vue'
import Modal from '../ui/Modal.vue'
import Panel from '../ui/Panel.vue'
import Pix from '../ui/Pix.vue'
import Seg from '../ui/Seg.vue'
import Select from '../ui/Select.vue'
import ActionModal from './ActionModal.vue'
import PlayerCard from './PlayerCard.vue'
import ServerTools from './ServerTools.vue'
import { current } from '../../lib/app/data'
import { actionIcon, actionsFor, drift, durations, playtime, since, until, verbs, type ActionDef, type GPlayer } from '../../lib/gameadmin'
import { live } from '../../lib/api/client'
import { banIdent, loadAll, meta, stateFor, unbanRow } from '../../lib/api/players'

const s = computed(() => stateFor(current().id, current().game))
const info = computed(() => (live ? meta[current().id] : undefined))
const refresh = () => live && loadAll(current().id, current().game)
onMounted(refresh)
watch(() => current().id, refresh)
const tab = ref<'online' | 'all' | 'bans' | 'history'>('online')
const query = ref('')
const picked = ref<string | null>(null)
const player = computed(() => s.value.players.find((p) => p.id === picked.value) ?? null)
watch(() => current().id, () => (picked.value = null))

const online = computed(() => s.value.players.filter((p) => p.online))
const idHint = computed(() => (s.value.game === 'fivem' ? 'license, Discord' : 'SteamID'))

const q = computed(() => query.value.trim().toLowerCase())
const shown = computed(() =>
  (tab.value === 'online' ? online.value : s.value.players)
    .filter((p) => !q.value || p.name.toLowerCase().includes(q.value) || p.ids.some((i) => i.value.toLowerCase().includes(q.value)) || p.job?.toLowerCase().includes(q.value))
    .sort((a, b) => Number(b.online) - Number(a.online) || b.session - a.session),
)
const bans = computed(() => s.value.bans.filter((b) => !q.value || [b.name, b.ident, b.reason, b.by].some((x) => x.toLowerCase().includes(q.value))))
const kind = ref<'all' | 'ban' | 'kick' | 'warn' | 'mute' | 'note'>('all')
const log = computed(() =>
  s.value.log
    .filter((l) => kind.value === 'all' || l.action === kind.value || (kind.value === 'ban' && l.action === 'unban') || (kind.value === 'mute' && l.action === 'unmute'))
    .filter((l) => !q.value || [l.player, l.action, l.reason ?? '', l.by, l.detail ?? ''].some((x) => x.toLowerCase().includes(q.value))),
)

const placeholder = computed(() => ({ online: 'Find a player', all: 'Find a player', bans: 'Filter by player, ID, reason or staff', history: 'Filter by player, action, reason or staff' })[tab.value])

const cols = 'grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1.6fr)_70px_90px_80px_40px]'

const card = ref<HTMLElement>()
function pick(p: GPlayer) {
  picked.value = picked.value === p.id ? null : p.id
  if (picked.value && window.innerWidth < 1280) nextTick(() => card.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

const acting = ref<{ p: GPlayer; a: ActionDef } | null>(null)
function rowItems(p: GPlayer): MenuItem[] {
  const acts = actionsFor(s.value.game)
  const get = (id: string) => acts.find((a) => a.id === id)!
  return [
    { label: 'Open profile', icon: 'players', run: () => (picked.value = p.id) },
    { label: 'Message…', icon: 'message', run: () => (acting.value = { p, a: get('message') }) },
    { label: 'Warn…', icon: 'warning', run: () => (acting.value = { p, a: get('warn') }) },
    { sep: true, label: '' },
    ...(p.online ? [{ label: 'Kick…', icon: 'logout' as const, danger: true, run: () => (acting.value = { p, a: get('kick') }) }] : []),
    { label: 'Ban…', icon: 'ban', danger: true, run: () => (acting.value = { p, a: get('ban') }) },
  ]
}

const adding = ref(false)
const nIdent = ref('')
const nName = ref('')
const nReason = ref('')
const nLen = ref(0)
const busy = ref(false)
function openAdd() {
  nIdent.value = ''
  nName.value = ''
  nReason.value = ''
  nLen.value = 0
  adding.value = true
}
async function addBan() {
  if (!nIdent.value.trim() || busy.value) return
  busy.value = true
  if (live) {
    const ok = await banIdent(s.value, nIdent.value.trim(), nName.value.trim(), nReason.value.trim(), nLen.value)
    busy.value = false
    if (ok) adding.value = false
    return
  }
  setTimeout(() => {
    banIdent(s.value, nIdent.value.trim(), nName.value.trim(), nReason.value.trim(), nLen.value)
    busy.value = false
    adding.value = false
  }, 400)
}


const timer = setInterval(() => {
  if (live) return void (document.visibilityState === 'visible' && loadAll(current().id, current().game))
  drift(s.value)
  for (const p of s.value.players) if (p.online && Math.random() > 0.7) p.session++
}, live ? 15000 : 3000)
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
    <Panel flush class="h-max min-w-0">
      <template #head>
        <div class="-mx-1 max-w-full overflow-x-auto px-1 scroll-thin">
          <Seg
            v-model="tab"
            :options="[
              { id: 'online', label: 'Online', count: online.length },
              { id: 'all', label: 'Everyone', count: s.players.length },
              { id: 'bans', label: 'Bans', count: s.bans.length },
              { id: 'history', label: 'History' },
            ]"
          />
        </div>
      </template>
      <template #actions>
        <Select
          v-if="tab === 'history'"
          v-model="kind"
          class="w-[130px]"
          :options="[
            { value: 'all', label: 'All actions' },
            { value: 'ban', label: 'Bans' },
            { value: 'kick', label: 'Kicks' },
            { value: 'warn', label: 'Warnings' },
            { value: 'mute', label: 'Mutes' },
            { value: 'note', label: 'Notes' },
          ]"
        />
        <button v-if="tab === 'bans'" class="btn btn-quiet h-8" @click="openAdd"><Ico name="plus" class="text-[14px]" />Ban an ID</button>
      </template>

      <p v-if="info?.error" class="flex items-start gap-2 border-b border-line px-4 py-2.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />{{ info.error }}</p>
      <p v-else-if="info && info.loaded && !info.reachable" class="flex items-start gap-2 border-b border-line px-4 py-2.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="info" class="mt-px shrink-0 text-[14px] text-warn" />The node is not answering, so nobody shows as online. Everyone who joined before is still here.</p>
      <div class="border-b border-line px-3 py-2">
        <label class="field field-wrap w-full text-ink-3">
          <Ico name="search" class="text-[14px]" />
          <input v-model="query" :placeholder="placeholder" class="text-ink placeholder:text-ink-3" />
        </label>
      </div>

      <template v-if="tab === 'online' || tab === 'all'">
        <div class="grid items-center border-b border-line px-4 py-2 text-[12px] text-ink-2" :class="cols">
          <span>Player</span>
          <span class="hidden text-right sm:block">Ping</span>
          <span class="hidden text-right sm:block">Session</span>
          <span class="hidden text-right sm:block">Total</span>
          <span />
        </div>
        <div class="divide-y divide-line">
          <div
            v-for="p in shown"
            :key="p.id"
            class="grid cursor-pointer items-center px-4 py-2.5 text-[13px] transition-colors"
            :class="[cols, picked === p.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_7%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]']"
            @click="pick(p)"
          >
            <span class="flex min-w-0 items-center gap-3">
              <Pix :seed="p.name" :size="30" :class="!p.online && 'opacity-50'" />
              <span class="min-w-0">
                <span class="flex items-center gap-1.5 font-medium">
                  <span class="truncate">{{ p.name }}</span>
                  <Ico v-if="p.admin" name="shield" class="shrink-0 text-[12px] text-accent" title="Admin" />
                  <Ico v-if="p.watched" name="eye" class="shrink-0 text-[12px] text-accent" title="Watched" />
                  <Ico v-if="p.muted" name="message" class="shrink-0 text-[12px] text-warn" title="Muted" />
                  <span v-if="p.warnings" class="flex shrink-0 items-center gap-0.5 text-[12px] font-normal text-warn" :title="`${p.warnings} warnings`"><Ico name="warning" class="text-[12px]" />{{ p.warnings }}</span>
                </span>
                <span class="block truncate text-[12px] text-ink-2">
                  <template v-if="!p.online">Offline · </template>
                  <template v-if="p.job">{{ p.job }} · </template>
                  <template v-else-if="p.team">{{ p.team }} · </template>
                  <span class="font-mono text-[11.5px]">{{ p.ids[0].value.length > 28 ? p.ids[0].value.slice(0, 22) + '…' : p.ids[0].value }}</span>
                </span>
              </span>
            </span>
            <span class="num hidden text-right text-ink-2 sm:block" :class="p.online && p.ping > 150 && '!text-warn'">{{ p.online ? `${p.ping} ms` : '' }}</span>
            <span class="num hidden text-right text-ink-2 sm:block">{{ p.online ? playtime(p.session) : '' }}</span>
            <span class="num hidden text-right text-ink-2 sm:block">{{ p.hours }}h</span>
            <span class="flex justify-end" @click.stop>
              <Menu :items="rowItems(p)" />
            </span>
          </div>
        </div>
        <Empty v-if="!shown.length" :title="query ? 'No player matches' : 'Nobody is online right now'" :body="query ? `Search by name or ${idHint}.` : 'Players show up here as soon as they join.'" />
      </template>

      <template v-else-if="tab === 'bans'">
        <div class="divide-y divide-line">
          <div v-for="b in bans" :key="b.id" class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
            <Ico name="ban" class="shrink-0 text-[15px] text-bad" />
            <span class="min-w-0 flex-1">
              <span class="block font-medium">{{ b.name }}</span>
              <span class="block truncate font-mono text-[11.5px] text-ink-2">{{ b.ident }}</span>
            </span>
            <span class="min-w-0 basis-full pl-[31px] sm:basis-[34%] sm:pl-0">
              <span class="block truncate">{{ b.reason }}</span>
              <span class="block text-[12px] text-ink-2">By {{ b.by }} · {{ since(b.at) }}</span>
            </span>
            <span class="num w-[96px] text-[12.5px] sm:text-right" :class="b.until === null ? 'text-bad' : 'text-ink-2'">{{ until(b) }}</span>
            <button class="btn btn-quiet h-7 px-2.5 text-[12.5px]" @click="unbanRow(s, b)">Unban</button>
          </div>
        </div>
        <Empty v-if="!bans.length" :title="query ? 'No ban matches' : 'Nobody is banned'" :body="query ? 'Try a name, an ID or a reason.' : 'Bans you make here or in game show up here.'" />
      </template>

      <template v-else>
        <div class="divide-y divide-line">
          <div v-for="l in log" :key="l.id" class="flex items-start gap-3 px-4 py-3 text-[13px]">
            <Ico :name="actionIcon[l.action]" class="mt-0.5 shrink-0 text-[14px]" :class="l.action === 'ban' || l.action === 'kick' ? 'text-bad' : l.action === 'warn' ? 'text-warn' : 'text-ink-2'" />
            <span class="min-w-0 flex-1">
              <span class="block">
                {{ l.by }} {{ verbs[l.action] }}
                <button class="font-medium hover:text-accent" @click="(picked = s.players.some((p) => p.id === l.playerId) ? l.playerId : null)">{{ l.player }}</button><template v-if="l.detail && l.action !== 'note' && l.action !== 'message'"> · {{ l.detail }}</template>
              </span>
              <span v-if="l.reason || l.action === 'note' || l.action === 'message'" class="block truncate text-[12.5px] text-ink-2">{{ l.reason ?? l.detail }}</span>
            </span>
            <span class="shrink-0 text-[12.5px] text-ink-2">{{ since(l.at) }}</span>
          </div>
        </div>
        <Empty v-if="!log.length" title="Nothing here" body="Kicks, bans, warnings and notes show up here." />
      </template>
    </Panel>

    <div ref="card" class="h-max min-w-0 scroll-mt-4 xl:sticky xl:top-4">
      <PlayerCard v-if="player" :key="player.id" :state="s" :player="player" closable @close="picked = null" />
      <ServerTools v-else :state="s" />
    </div>

    <ActionModal v-if="acting" :state="s" :player="acting.p" :action="acting.a" @close="acting = null" />

    <Modal v-if="adding" title="Ban an ID" :body="`Blocks someone who is not online, by their ${idHint}.`" :width="440" @close="adding = false">
      <div class="grid gap-4">
        <div>
          <label class="mb-1.5 block text-[12.5px] font-medium">{{ s.game === 'fivem' ? 'Identifier' : 'SteamID' }}</label>
          <input v-model="nIdent" class="field w-full font-mono text-[12.5px]" :placeholder="s.game === 'fivem' ? 'license:3f2a…' : s.game === 'gmod' ? 'STEAM_0:1:12345678' : '76561198000000000'" />
        </div>
        <div>
          <label class="mb-1.5 block text-[12.5px] font-medium">Name</label>
          <input v-model="nName" class="field w-full" placeholder="So you know who it was later" />
        </div>
        <div>
          <label class="mb-1.5 block text-[12.5px] font-medium">Reason</label>
          <input v-model="nReason" class="field w-full" placeholder="They see this when they try to join" @keydown.enter="addBan" />
        </div>
        <div>
          <label class="mb-1.5 block text-[12.5px] font-medium">How long</label>
          <Select v-model="nLen" class="w-full" :options="durations.map((d) => ({ value: d.value, label: d.label }))" />
        </div>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="adding = false">Cancel</button>
        <button class="btn danger ml-auto h-8" :disabled="!nIdent.trim() || busy" @click="addBan"><Ico name="ban" class="text-[14px]" />Ban</button>
      </template>
    </Modal>

  </div>
</template>

<style scoped>
.danger {
  color: #fff;
  background: var(--color-bad);
}
.danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--color-bad) 86%, #000);
}
</style>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico, { type IconRole } from '../components/Ico.vue'
import CrashHelp from '../components/CrashHelp.vue'
import PerformancePanel from '../components/PerformancePanel.vue'
import UsageRail from '../components/UsageRail.vue'
import Rows from '../components/skel/Rows.vue'
import Loaded from '../components/skel/Loaded.vue'
import PlayerFace from '../components/ui/PlayerFace.vue'
import Logo from '../components/ui/Logo.vue'
import Panel from '../components/ui/Panel.vue'
import SlotOutlet from '../components/plugins/SlotOutlet.vue'
import { consoleOpen } from '../lib/consolebar'
import { ago, backups, size } from '../lib/data'
import { openLater } from '../lib/docs'
import { hasPlayers, isProxy, runsMods, runsPlugins } from '../lib/features'
import { tweaks } from '../lib/tweaks'
import { health, live, onBack } from '../lib/api/health'
import { say as sayAll } from '../lib/api/players'
import { can } from '../lib/api/settings'
import { go, type Page } from '../lib/nav'
import { initials } from '../lib/server'
import { current } from '../lib/app/data'
import { openServer } from '../lib/app/route'
import { toast } from '../lib/toast'
import { activityState, loadActivity } from '../lib/api/activity'
import { backupState, createBackup, loadBackups } from '../lib/api/backups'
import { loadCrashes, type LiveCrash } from '../lib/api/crashes'
import { schedulesApi } from '../lib/api/automation'
import { usageRaw } from '../lib/api/usage'
import { limits } from '../lib/runtime'
import { currentId } from '../lib/app/data'
import type { Schedule, UsagePoint } from '../lib/api/contract'

const server = currentId.value
const liveCrashes = ref<LiveCrash[]>([])
const week = ref<UsagePoint[] | null>(null)
const day = ref<UsagePoint[] | null>(null)
const plans = ref<Schedule[] | null>(null)

function load() {
  if (can('activity.read')) loadActivity()
  if (can('backups.read')) loadBackups(server)
  if (can('console.read')) loadCrashes(server).then((x) => (liveCrashes.value = x), () => {})
  if (can('usage.read')) {
    usageRaw(server, '7d').then((x) => (week.value = x.points), () => {})
    usageRaw(server, '24h').then((x) => (day.value = x.points), () => {})
  }
  if (can('schedules.read')) schedulesApi.list(server).then((x) => (plans.value = x), () => {})
}
onMounted(load)
onBack(load)

const inMins = (t: string) => {
  const m = Math.max(0, Math.round((new Date(t).getTime() - Date.now()) / 60000))
  return m < 60 ? `in ${m} min` : m < 1440 ? `in ${Math.floor(m / 60)}h ${m % 60}m` : `in ${Math.floor(m / 1440)} days`
}

const stats = computed(() => {
  const w = (week.value ?? []).filter((p) => p.cpu !== null || p.mem !== null)
  const weekAgo = Date.now() - 7 * 86400000
  const crashes = liveCrashes.value.filter((c) => c.at > weekAgo).length
  const seen = (day.value ?? []).flatMap((p) => (p.players === null ? [] : [p.players]))
  const next = (plans.value ?? []).filter((p) => p.enabled && p.nextRunAt).sort((a, b) => a.nextRunAt!.localeCompare(b.nextRunAt!))[0]
  const made = backups.filter((b) => !b.making)
  return [
    { label: 'Online this week', value: w.length ? `${((w.length / week.value!.length) * 100).toFixed(1)}%` : 'Not known yet', sub: crashes ? `${crashes} ${crashes === 1 ? 'crash' : 'crashes'}, see why` : liveCrashes.value.length ? 'Older crashes, see why' : 'No crashes' },
    ...(hasPlayers(current().game) ? [{ label: 'Peak players today', value: seen.length ? String(Math.max(...seen)) : 'Not known yet', sub: live() ? (health.players === null ? 'The game does not say who is on' : `${health.players} on now`) : 'Not running' }] : []),
    { label: 'Last backup', value: made[0] ? ago(made[0].ago) : backupState.loaded ? 'None yet' : 'Not known yet', sub: backupState.loaded ? `${made.length} kept` : '' },
    { label: 'Next task', value: next ? inMins(next.nextRunAt!) : plans.value ? 'None' : 'Not known yet', sub: next ? next.name : plans.value ? 'Nothing scheduled' : '' },
  ]
})

const recent = computed(() => (activityState.server === server ? activityState.items.slice(0, 6) : []))
const message = ref('')
const backingUp = ref(false)

const saying = ref(false)
async function say() {
  const text = message.value.trim()
  if (!text || saying.value) return
  saying.value = true
  if (await sayAll(server, text)) {
    toast({ title: 'Sent to everyone', body: health.players === null ? undefined : `${health.players} ${health.players === 1 ? 'player is' : 'players are'} on.` })
    message.value = ''
  }
  saying.value = false
}

async function backup() {
  if (backingUp.value) return
  backingUp.value = true
  const row = await createBackup('Manual backup', false, server)
  backingUp.value = false
  if (row) toast({ title: 'Backup finished', body: `${size(row.size)}.`, action: { label: 'View', run: () => openServer('Backups', server) } })
}

type Quick = { label: string; hint: string; icon: IconRole; run: () => void }
const configs: Record<string, string> = { minecraft: 'server.properties', fivem: 'server.cfg', gmod: 'garrysmod/cfg/server.cfg' }
const actions = computed<Quick[]>(() => {
  const g = current()
  const file = isProxy(g.loader) ? undefined : configs[g.game]
  const add: Quick | null =
    g.game === 'minecraft' && runsPlugins(g.loader)
      ? { label: 'Add a plugin', hint: 'From Modrinth and Hangar', icon: 'plugins', run: () => go('Content', 'Plugins') }
      : g.game === 'minecraft' && runsMods(g.loader)
        ? { label: 'Add a mod', hint: 'From Modrinth', icon: 'mods', run: () => go('Content', 'Mods') }
        : g.game === 'rust'
          ? { label: 'Add a plugin', hint: 'From uMod', icon: 'plugins', run: () => go('Content', 'Plugins') }
          : g.game === 'gmod'
            ? { label: 'Add an addon', hint: 'From the Steam Workshop', icon: 'mods', run: () => go('Content', 'Workshop') }
            : null
  return [
    ...(can('console.read') ? [{ label: 'Console', hint: 'Or press ` anywhere', icon: 'console' as const, run: () => (tweaks.consoleBar ? (consoleOpen.value = true) : go('Console')) }] : []),
    ...(add && can('content.install') ? [add] : []),
    ...(can('people.invite') ? [{ label: 'Invite someone', hint: 'Give a friend access', icon: 'invite' as const, run: () => go('Settings', 'People') }] : []),
    ...(file && can('files.read-content')
      ? [
          {
            label: `Edit ${file.split('/').at(-1)}`,
            hint: 'Opens in Files',
            icon: 'filecode' as const,
            run: () => {
              openLater(server, file)
              go('Files')
            },
          },
        ]
      : []),
  ]
})

const open = (p: Page) => go(p)
const crashes = ref(false)
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_348px]">
    <SlotOutlet name="server.overview" class="min-w-0">
      <template #stats>
      <section class="sheet p-1.5">
          <div class="inset grid grid-cols-2 md:auto-cols-fr md:grid-flow-col md:grid-cols-none md:divide-x md:divide-line">
            <div v-for="s in stats" :key="s.label" class="px-4 py-3.5">
              <div class="text-[12px] text-ink-2">{{ s.label }}</div>
              <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ s.value }}</div>
              <button v-if="s.label === 'Online this week' && liveCrashes.length > 0" class="truncate text-[12px] text-ink-2 underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2 hover:text-ink" @click="crashes = true">{{ s.sub }}</button>
              <div v-else class="truncate text-[12px] text-ink-2">{{ s.sub }}</div>
            </div>
          </div>
        <CrashHelp v-if="crashes" :reports="liveCrashes" @close="crashes = false" />
      </section>
      </template>

      <template #performance><PerformancePanel /></template>

      <template #activity>
      <div class="grid grid-cols-1 items-start gap-4 2xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Panel v-if="can('activity.read')" title="Recent activity" flush>
          <template #actions>
            <button class="btn h-7 px-2 text-[12px] text-ink-2 hover:text-ink" @click="open('Activity')">See all<Ico name="right" class="text-[13px]" /></button>
          </template>
          <Loaded :until="activityState.server === server && (recent.length > 0 || !activityState.loading)">
            <template #skeleton><Rows :n="5" /></template>
          <div v-if="activityState.error && !recent.length" class="flex flex-wrap items-center gap-2 px-4 py-3.5 text-[13px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ activityState.error }}</span><button class="btn btn-quiet h-8" @click="loadActivity()">Try again</button></div>
          <p v-else-if="!recent.length" class="px-4 py-3.5 text-[13px] text-ink-2">Nothing has happened on this server yet.</p>
          <div v-else class="divide-y divide-line">
            <button v-for="a in recent" :key="a.id" class="flex h-11 w-full items-center gap-3 px-4 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="open('Activity')">
              <PlayerFace v-if="a.player" :name="a.who" :size="20" />
              <span v-else-if="a.who === 'System'" class="grid size-5 shrink-0 place-items-center"><Logo :size="18" /></span>
              <span v-else class="grid size-5 shrink-0 place-items-center rounded-full well-fill text-[8.5px] font-semibold text-ink-2">{{ initials(a.who) }}</span>
              <span class="min-w-0 flex-1 truncate">
                <span class="font-medium">{{ a.who === 'System' ? 'Imperium' : a.who.split(' ')[0] }}</span>
                <span class="text-ink-2">{{ ' ' + a.text }}</span>
              </span>
              <span class="num shrink-0 text-[12px] text-ink-2">{{ ago(a.at) }}</span>
            </button>
          </div>
          </Loaded>
        </Panel>

        <Panel title="Quick actions" flush>
          <div class="divide-y divide-line">
            <form v-if="hasPlayers(current().game) && can('players.message')" class="flex gap-2 p-3" @submit.prevent="say">
              <input v-model="message" :disabled="!live()" :placeholder="!live() ? 'The server is not running' : health.players ? `Say something to ${health.players} ${health.players === 1 ? 'player' : 'players'}` : 'Say something in chat'" aria-label="Say something in chat" class="field min-w-0 flex-1" />
              <button class="btn btn-quiet h-8" :disabled="!message.trim() || !live() || saying">{{ saying ? 'Sending' : 'Send' }}</button>
            </form>
            <button v-if="can('backups.create') && limits.backups" class="group flex h-11 w-full items-center gap-3 px-4 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" :disabled="backingUp" @click="backup">
              <span v-if="backingUp" class="size-[15px] animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
              <Ico v-else name="backups" class="text-[15px] text-ink-2" />
              <span class="flex-1 font-medium">{{ backingUp ? 'Backing up' : 'Back up now' }}</span>
            </button>
            <button v-for="q in actions" :key="q.label" class="group flex h-11 w-full items-center gap-3 px-4 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="q.run">
              <Ico :name="q.icon" class="text-[15px] text-ink-2" />
              <span class="flex-1 truncate font-medium">{{ q.label }}</span>
              <span class="truncate text-[12px] text-ink-2">{{ q.hint }}</span>
              <Ico name="right" class="text-[14px] text-ink-2" />
            </button>
          </div>
        </Panel>
      </div>
      </template>
    </SlotOutlet>
    <div class="flex flex-col gap-4">
      <UsageRail />
    </div>
  </div>
</template>

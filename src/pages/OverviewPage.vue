<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico, { type IconRole } from '../components/Ico.vue'
import CrashHelp from '../components/CrashHelp.vue'
import PerformancePanel from '../components/PerformancePanel.vue'
import UsageRail from '../components/UsageRail.vue'
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import Head from '../components/ui/Head.vue'
import Logo from '../components/ui/Logo.vue'
import Panel from '../components/ui/Panel.vue'
import { consoleOpen } from '../lib/consolebar'
import { ago, backups } from '../lib/data'
import { send, state } from '../lib/mock'
import { go, type Page } from '../lib/nav'
import { activity, initials } from '../lib/server'
import { current } from '../lib/app/data'
import { toast } from '../lib/toast'
import { live } from '../lib/api/client'
import { activityState, loadActivity } from '../lib/api/activity'
import { createBackup, loadBackups } from '../lib/api/backups'
import { loadCrashes, type LiveCrash } from '../lib/api/crashes'
import { schedulesApi } from '../lib/api/automation'
import { usageRaw } from '../lib/api/usage'
import { currentId } from '../lib/app/data'
import type { Schedule, UsagePoint } from '../lib/api/contract'

const liveCrashes = ref<LiveCrash[]>([])
const week = ref<UsagePoint[] | null>(null)
const day = ref<UsagePoint[] | null>(null)
const plans = ref<Schedule[]>([])

if (live)
  watch(
    currentId,
    (id) => {
      liveCrashes.value = []
      week.value = day.value = null
      plans.value = []
      loadActivity()
      loadBackups()
      loadCrashes(id).then((x) => currentId.value === id && (liveCrashes.value = x)).catch(() => {})
      usageRaw(id, '7d').then((x) => currentId.value === id && (week.value = x.points)).catch(() => {})
      usageRaw(id, '24h').then((x) => currentId.value === id && (day.value = x.points)).catch(() => {})
      schedulesApi.list(id).then((x) => currentId.value === id && (plans.value = x)).catch(() => {})
    },
    { immediate: true },
  )

const inMins = (t: string) => {
  const m = Math.max(0, Math.round((new Date(t).getTime() - Date.now()) / 60000))
  return m < 60 ? `in ${m} min` : m < 1440 ? `in ${Math.floor(m / 60)}h ${m % 60}m` : `in ${Math.floor(m / 1440)} days`
}

const liveStats = computed(() => {
  const w = week.value ?? []
  const up = w.filter((p) => p.cpu !== null).length
  const weekAgo = Date.now() - 7 * 86400000
  const crashes = liveCrashes.value.filter((c) => c.at > weekAgo).length
  const peak = Math.max(0, ...(day.value ?? []).map((p) => p.players ?? 0))
  const next = plans.value.filter((p) => p.enabled && p.nextRunAt).sort((a, b) => a.nextRunAt!.localeCompare(b.nextRunAt!))[0]
  return [
    { label: 'Online this week', value: w.length && up ? `${((up / w.length) * 100).toFixed(1)}%` : '–', sub: crashes ? `${crashes} ${crashes === 1 ? 'crash' : 'crashes'}, see why` : liveCrashes.value.length ? 'Older crashes, see why' : 'No crashes' },
    { label: 'Peak players today', value: day.value ? String(peak) : '–', sub: `${current().players} on now` },
    { label: 'Last backup', value: backups[0] ? ago(backups[0].ago) : 'None yet', sub: `${backups.length} kept` },
    { label: 'Next task', value: next ? inMins(next.nextRunAt!) : 'None', sub: next ? next.name : 'Nothing scheduled' },
  ]
})

const recent = computed(() => (live ? activityState.items : activity).slice(0, 6))
const message = ref('')
const backingUp = ref(false)

function say() {
  if (!message.value.trim()) return
  send(`say ${message.value}`)
  toast({ title: 'Sent to everyone', body: `${state.online.length} players saw it.` })
  message.value = ''
}

async function backupLive() {
  const row = await createBackup('Manual backup', false)
  backingUp.value = false
  if (row) toast({ title: 'Backup started', body: 'It shows in Backups once the node finishes it.', action: { label: 'View', run: () => go('Backups') } })
}

function backup() {
  if (backingUp.value) return
  backingUp.value = true
  if (live) return void backupLive()
  setTimeout(() => {
    backups.unshift({ id: Math.max(0, ...backups.map((b) => b.id)) + 1, name: 'Manual backup', ago: 0, size: 2.53 * 1024 ** 3, kind: 'Manual', where: 'B2' })
    backingUp.value = false
    toast({ title: 'Backup finished', body: '2.53 GiB, stored on Backblaze B2', action: { label: 'View', run: () => go('Backups') } })
  }, 2400)
}

const actions: { label: string; hint: string; icon: IconRole; run: () => void }[] = [
  { label: 'Console', hint: 'Or press ` anywhere', icon: 'console', run: () => (consoleOpen.value = true) },
  { label: 'Add a plugin', hint: 'Hangar, Spigot and Modrinth', icon: 'plugins', run: () => go('Content', 'Plugins') },
  { label: 'Invite someone', hint: 'Give a friend access', icon: 'invite', run: () => go('Settings', 'People') },
  { label: 'Edit server.properties', hint: 'Opens in Files', icon: 'filecode', run: () => go('Files') },
]

const mockStats = computed(() => [
  { label: 'Online this week', value: '99.8%', sub: 'one crash, back in 22s' },
  { label: 'Peak players today', value: '9', sub: `${state.online.length} on now` },
  { label: 'Last backup', value: ago(backups[0]?.ago ?? 0), sub: `${backups.length} kept` },
  { label: 'Next task', value: 'in 19 min', sub: 'Clear dropped items' },
])

const stats = computed(() => (live ? liveStats.value : mockStats.value))
const open = (p: Page) => go(p)
const crashes = ref(false)
const mc = computed(() => current().game === 'minecraft')
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_348px]">
    <div class="flex min-w-0 flex-col gap-4">
      <section class="sheet p-1.5">
        <Loaded id="srv-overview-stats">
          <template #skeleton>
            <div class="inset grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-line">
              <div v-for="(s, i) in stats" :key="s.label" class="px-4 py-3.5">
                <div class="text-[12px] text-ink-3">{{ s.label }}</div>
                <Line class="mt-0.5 text-[17px]" :style="{ width: `${40 + ((i * 23) % 30)}%` }" />
                <Line class="w-3/4 text-[12px]" />
              </div>
            </div>
          </template>
          <div class="inset grid grid-cols-2 md:grid-cols-4 md:divide-x md:divide-line">
            <div v-for="s in stats" :key="s.label" class="px-4 py-3.5">
              <div class="text-[12px] text-ink-3">{{ s.label }}</div>
              <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ s.value }}</div>
              <button v-if="s.label === 'Online this week' && (live ? liveCrashes.length > 0 : mc)" class="truncate text-[12px] text-ink-3 underline decoration-[color-mix(in_srgb,currentColor_40%,transparent)] underline-offset-2 hover:text-ink" @click="crashes = true">{{ s.sub }}</button>
              <div v-else class="truncate text-[12px] text-ink-3">{{ s.sub }}</div>
            </div>
          </div>
        </Loaded>
        <CrashHelp v-if="crashes" :reports="live ? liveCrashes : undefined" @close="crashes = false" />
      </section>

      <PerformancePanel />

      <div class="grid grid-cols-1 items-start gap-4 2xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Panel title="Recent activity" flush>
          <template #actions>
            <button class="btn h-7 px-2 text-[12px] text-ink-3 hover:text-ink" @click="open('Activity')">See all<Ico name="right" class="text-[13px]" /></button>
          </template>
          <Loaded id="srv-overview-activity">
            <template #skeleton>
              <div class="divide-y divide-line">
                <div v-for="(a, i) in recent" :key="a.id" class="flex h-11 items-center gap-3 px-4 text-[13px]">
                  <Bone class="size-5 shrink-0" />
                  <Line :style="{ width: `${38 + ((i * 29) % 34)}%` }" />
                  <Line class="ml-auto w-12 shrink-0 text-[12px]" />
                </div>
              </div>
            </template>
          <div class="divide-y divide-line">
            <button v-for="a in recent" :key="a.id" class="flex h-11 w-full items-center gap-3 px-4 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="open('Activity')">
              <Head v-if="a.player" :name="a.who" :size="20" />
              <span v-else-if="a.who === 'System'" class="grid size-5 shrink-0 place-items-center"><Logo :size="18" /></span>
              <span v-else class="grid size-5 shrink-0 place-items-center rounded-full well-fill text-[8.5px] font-semibold text-ink-2">{{ initials(a.who) }}</span>
              <span class="min-w-0 flex-1 truncate">
                <span class="font-medium">{{ a.who === 'System' ? 'Imperium' : a.who.split(' ')[0] }}</span>
                <span class="text-ink-2">{{ ' ' + a.text }}</span>
              </span>
              <span class="num shrink-0 text-[12px] text-ink-3">{{ ago(a.at) }}</span>
            </button>
          </div>
          </Loaded>
        </Panel>

        <Panel title="Quick actions" flush>
          <div class="divide-y divide-line">
            <form class="flex gap-2 p-3" @submit.prevent="say">
              <input v-model="message" :placeholder="state.online.length ? `Say something to ${state.online.length} players` : 'Nobody is online'" class="field min-w-0 flex-1" />
              <button class="btn btn-quiet h-8" :disabled="!message.trim()">Send</button>
            </form>
            <button class="group flex h-11 w-full items-center gap-3 px-4 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" :disabled="backingUp" @click="backup">
              <span v-if="backingUp" class="size-[15px] animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
              <Ico v-else name="backups" class="text-[15px] text-ink-3" />
              <span class="flex-1 font-medium">{{ backingUp ? 'Backing up' : 'Back up now' }}</span>
              <span class="text-[12px] text-ink-3">About 40 seconds</span>
            </button>
            <button v-for="q in actions" :key="q.label" class="group flex h-11 w-full items-center gap-3 px-4 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="q.run">
              <Ico :name="q.icon" class="text-[15px] text-ink-3" />
              <span class="flex-1 truncate font-medium">{{ q.label }}</span>
              <span class="truncate text-[12px] text-ink-3">{{ q.hint }}</span>
              <Ico name="right" class="text-[14px] text-ink-3 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </Panel>
      </div>
    </div>
    <div class="flex flex-col gap-4">
      <UsageRail />
    </div>
  </div>
</template>

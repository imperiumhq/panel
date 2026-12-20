<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Spin from '../../shell/ui/Spin.vue'
import { pickServer, servers } from '../../lib/app/data'
import { gameLabel, gameOf, nodes, softwareLabel, softwareOf } from '../../lib/app/games'
import { draft, resetDraft } from '../../lib/app/newserver'
import { openServer } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { api, live, message } from '../../lib/api/client'
import { createServer, templateFor, waitInstalled } from '../../lib/api/create'
import { filesApi, serverApi } from '../../lib/api/server'
import { loadServers } from '../../lib/api/sync'

const emit = defineEmits<{ jump: [i: number] }>()
const g = computed(() => gameOf(draft.game)!)
const sw = computed(() => softwareOf(g.value, draft.software)!)
const node = computed(() => nodes.find((n) => n.id === draft.node)!)
const ip = computed(() => ({ fsn1: '198.51.100.33', hel2: '198.51.100.25', ash1: '198.51.100.20' })[draft.node] ?? '198.51.100.33')
const address = computed(() => {
  if (!g.value.port) return 'No address needed'
  if (live) return `Next free port on ${node.value.name}`
  const host = draft.useSub && draft.sub ? `${draft.sub}.${draft.domain}` : ip.value
  return g.value.srv && draft.useSub ? host : `${host}:${draft.port}`
})
const cores = (n: number) => `${n} ${n === 1 ? 'core' : 'cores'}`

const extras = computed(() => {
  const out = [draft.start ? 'Starts when ready' : 'Stays off']
  if (draft.backup) out.push('nightly backups')
  if (!live && draft.pack && sw.value.pack) out.push(sw.value.pack.name.toLowerCase())
  return out.join(', ').replace(/^./, (c) => c.toUpperCase())
})

const rows = computed(() => [
  { k: 'Game', v: `${gameLabel(g.value)}, ${softwareLabel(sw.value, draft.version)}`, step: 0 },
  { k: 'Folder', v: draft.folder, step: 2 },
  { k: 'Resources', v: `${draft.memory} GB, ${cores(draft.cpu)}, ${draft.disk} GB disk`, step: 3 },
  { k: 'Node', v: `${node.value.name}, ${node.value.where}`, step: 3 },
  { k: 'Address', v: address.value, mono: !!g.value.port && !live, step: 4 },
  { k: 'Extras', v: extras.value, step: 5 },
])

const image = computed(() => {
  if (g.value.id === 'minecraft') return `ghcr.io/imperiumhq/java:${draft.version.startsWith('1.12') || draft.version.startsWith('1.16') ? '8' : '21'}`
  if (g.value.id === 'discord') return `ghcr.io/imperiumhq/${draft.software}:${draft.version.split(' ')[0]}`
  if (g.value.id === 'bedrock') return 'ghcr.io/imperiumhq/bedrock:latest'
  return 'ghcr.io/imperiumhq/steamcmd:debian'
})

type Task = { label: string; detail?: string; size?: number; unit?: string; ms: number; run?: (ctx: { id: string }) => Promise<void> }
const stopped = { stop: false }
const soft = (title: string, p: Promise<unknown>) => p.then(() => {}).catch((e) => toast({ title, body: message(e), tone: 'bad' }, 6000))
const liveTasks = computed<Task[]>(() => {
  const t: Task[] = [
    {
      label: `Reserving room on ${node.value.name}`,
      detail: `${draft.memory} GB, ${cores(draft.cpu)}`,
      ms: 0,
      run: async (ctx) => {
        ctx.id = (await createServer(draft)).id
      },
    },
    {
      label: `Installing ${sw.value.name}`,
      detail: templateFor(draft.game, draft.software)?.name,
      ms: 0,
      run: async (ctx) => {
        if (!(await waitInstalled(ctx.id, stopped))) toast({ title: 'Still installing', body: 'It keeps going on the node. Watch it in the console.', tone: 'info' })
      },
    },
  ]
  if (g.value.eula && draft.eula) t.push({ label: 'Accepting the EULA', ms: 0, run: (ctx) => soft('Could not write eula.txt', filesApi.write(ctx.id, '/eula.txt', 'eula=true\n')) })
  if (draft.backup)
    t.push({
      label: 'Scheduling nightly backups',
      ms: 0,
      run: (ctx) => soft('Could not add the nightly backup', api.post(`/servers/${ctx.id}/schedules`, { name: 'Nightly backup', cron: '0 4 * * *', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', enabled: true, onlyWhenOnline: false, steps: [{ action: 'backup', payload: '', delaySecs: 0, continueOnFailure: false }] })),
    })
  if (draft.start) t.push({ label: g.value.id === 'minecraft' ? 'First start, making the world' : 'First start', ms: 0, run: (ctx) => soft('Could not start it', serverApi.power(ctx.id, 'start')) })
  return t
})

async function runLive() {
  at.value = 0
  prog.value = 0
  const ctx = { id: '' }
  const list = liveTasks.value
  try {
    for (let i = 0; i < list.length && !stopped.stop; i++) {
      at.value = i
      await list[i]!.run!(ctx)
    }
  } catch (e) {
    toast({ title: ctx.id ? 'Setup stopped' : 'Could not create the server', body: message(e), tone: 'bad' }, 7000)
    if (!ctx.id) {
      at.value = -1
      draft.phase = 'edit'
      return
    }
  }
  if (stopped.stop) return
  at.value = list.length
  draft.phase = 'done'
  await loadServers().catch(() => {})
  land = setTimeout(() => {
    const name = draft.name.trim()
    toast({ title: `${name} is ready`, body: draft.start ? 'It is starting now.' : 'Start it from the overview.' })
    resetDraft()
    pickServer(ctx.id)
    openServer()
  }, 900)
}

const tasks = computed<Task[]>(() => {
  if (live) return liveTasks.value
  const t: Task[] = [{ label: `Reserving room on ${node.value.name}`, detail: `${draft.memory} GB, ${cores(draft.cpu)}`, ms: 700 }]
  t.push({ label: 'Pulling the image', detail: image.value, size: g.value.id === 'discord' ? 68 : 312, unit: 'MB', ms: 1800 })
  if (g.value.id === 'discord') t.push({ label: `Setting up ${sw.value.name} ${draft.version}`, ms: 900 })
  else if (['rust', 'valheim', 'palworld'].includes(g.value.id)) t.push({ label: `Downloading ${g.value.name} with SteamCMD`, size: g.value.id === 'rust' ? 7.4 : 1.9, unit: 'GB', ms: 2600 })
  else t.push({ label: `Downloading ${sw.value.name} ${draft.version}`, size: g.value.id === 'minecraft' ? 48 : 22, unit: 'MB', ms: 1500 })
  if (draft.pack && sw.value.pack) t.push({ label: `Installing ${sw.value.pack.name.toLowerCase()}`, detail: `${sw.value.pack.items.length} add-ons`, ms: 1200 })
  if (g.value.port && draft.useSub) t.push({ label: 'Adding the address', detail: `${draft.sub}.${draft.domain}`, ms: 800 })
  if (draft.backup) t.push({ label: 'Scheduling nightly backups', ms: 400 })
  if (draft.start && g.value.id !== 'discord') t.push({ label: g.value.id === 'minecraft' ? 'First start, making the world' : 'First start', ms: 2200 })
  return t
})

const at = ref(draft.phase === 'edit' ? -1 : 0)
const prog = ref(0)
let timer: ReturnType<typeof setInterval> | undefined
let land: ReturnType<typeof setTimeout> | undefined

function run() {
  if (live) return void runLive()
  at.value = 0
  prog.value = 0
  const tick = 50
  timer = setInterval(() => {
    const cur = tasks.value[at.value]
    if (!cur) return
    prog.value = Math.min(1, prog.value + tick / cur.ms)
    if (prog.value >= 1) {
      at.value++
      prog.value = 0
      if (at.value >= tasks.value.length) {
        clearInterval(timer)
        done()
      }
    }
  }, tick)
}

function done() {
  draft.phase = 'done'
  const id = `new-${Date.now().toString(36)}`
  servers.unshift({
    id,
    name: draft.name.trim(),
    game: draft.game,
    loader: draft.software,
    icon: draft.icon || undefined,
    version: g.value.id === 'minecraft' || g.value.id === 'discord' ? `${sw.value.name} ${draft.version}` : `${g.value.name} · ${sw.value.name}`,
    address: g.value.port ? address.value : 'No public address',
    node: node.value.name,
    power: draft.start ? 'running' : 'offline',
    players: 0,
    slots: g.value.id === 'discord' ? 0 : 20,
    cpu: Array.from({ length: 24 }, (_, i) => (draft.start ? 4 + Math.round(Math.abs(Math.sin(i / 2)) * 6) : 1)),
    cpuMax: draft.cpu * 100,
    ram: draft.start ? +(draft.memory * 0.35).toFixed(1) : 0,
    ramMax: draft.memory,
    folder: draft.folder,
    tags: [],
  })
  land = setTimeout(() => {
    const name = draft.name.trim()
    toast({ title: `${name} is ready`, body: draft.start ? 'It is running now.' : 'Start it from the overview.' })
    resetDraft()
    openServer()
  }, 1100)
}

watch(
  () => draft.phase,
  (p) => p === 'installing' && at.value < 0 && run(),
  { immediate: true },
)
onBeforeUnmount(() => {
  stopped.stop = true
  clearInterval(timer)
  clearTimeout(land)
})

const shown = (t: Task, i: number) => {
  if (i < at.value) return t.size ? `${t.size} ${t.unit}` : t.detail
  if (i === at.value && t.size) return `${(t.size * prog.value).toFixed(t.unit === 'GB' ? 1 : 0)} of ${t.size} ${t.unit}`
  return t.detail
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <div class="flex items-center gap-3.5">
      <ServerIcon :game="draft.game" :loader="draft.software" :src="draft.icon" :size="40" />
      <div class="min-w-0 flex-1">
        <div class="truncate text-[15px] font-semibold tracking-[-0.015em]">{{ draft.name }}</div>
        <div class="truncate text-[12.5px] text-ink-3">{{ draft.desc || softwareLabel(sw, draft.version) }}</div>
      </div>
      <button v-if="draft.phase === 'edit'" class="shrink-0 text-[12.5px] text-ink-3 hover:text-ink" @click="emit('jump', 2)">Edit</button>
    </div>

    <Transition name="swap" mode="out-in">
      <dl v-if="draft.phase === 'edit'" key="rows" class="divide-y divide-line rounded-[var(--r-inner)] text-[13px] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <div v-for="r in rows" :key="r.k" class="flex items-center gap-4 px-4 py-2.5">
          <dt class="w-[76px] shrink-0 text-ink-3">{{ r.k }}</dt>
          <dd class="min-w-0 flex-1 truncate" :class="r.mono && 'font-mono text-[12.5px]'">{{ r.v }}</dd>
          <button class="shrink-0 text-[12.5px] text-ink-3 hover:text-ink" @click="emit('jump', r.step)">Edit</button>
        </div>
      </dl>

      <ol v-else key="install" class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <li v-for="(t, i) in tasks" :key="t.label" class="relative flex items-center gap-3 overflow-hidden px-4 py-3 text-[13px]">
          <span class="grid size-[18px] shrink-0 place-items-center">
            <span v-if="i < at" class="tick grid size-[18px] place-items-center rounded-full bg-good text-white"><Ico name="check" class="text-[11px]" /></span>
            <Spin v-else-if="i === at" :size="15" class="text-accent" />
            <span v-else class="size-[7px] rounded-full bg-edge" />
          </span>
          <span class="min-w-0 flex-1 truncate" :class="i > at ? 'text-ink-3' : i === at ? 'font-medium' : 'text-ink-2'">{{ t.label }}</span>
          <span v-if="shown(t, i)" class="num hidden max-w-[45%] shrink-0 truncate font-mono text-[11.5px] text-ink-3 sm:block">{{ shown(t, i) }}</span>
          <span v-if="i === at && t.size" class="absolute inset-x-0 bottom-0 h-[2px]"><span class="block h-full bg-accent transition-[width] duration-100" :style="{ width: `${prog * 100}%` }" /></span>
        </li>
      </ol>
    </Transition>

    <p v-if="draft.phase === 'edit'" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-3"><Ico name="info" class="mt-px text-[14px]" />Nothing is set up until you press Create server.</p>
    <p v-else-if="draft.phase === 'done'" class="flex items-center gap-2 text-[12.5px] text-good"><Ico name="check" class="text-[14px]" />Done. Opening {{ draft.name }}…</p>
    <p v-else class="num text-[12.5px] text-ink-3">Step {{ Math.min(at + 1, tasks.length) }} of {{ tasks.length }}</p>
  </div>
</template>

<style scoped>
.tick {
  animation: tick 0.35s var(--ease-out-soft) both;
}
@keyframes tick {
  from {
    transform: scale(0.6);
    opacity: 0;
  }
}
.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.24s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.swap-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.swap-leave-to {
  opacity: 0;
}
</style>

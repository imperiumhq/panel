<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Spin from '../../shell/ui/Spin.vue'
import { pickServer } from '../../lib/app/data'
import { gameLabel, gameOf, nodes, softwareLabel, softwareOf } from '../../lib/app/games'
import { draft, resetDraft } from '../../lib/app/newserver'
import { openServer } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { api, message } from '../../lib/api/client'
import { createServer, templateFor, waitInstalled } from '../../lib/api/create'
import { filesApi, serverApi } from '../../lib/api/server'
import { loadServers } from '../../lib/api/sync'

const emit = defineEmits<{ jump: [i: number] }>()
const g = computed(() => gameOf(draft.game)!)
const sw = computed(() => softwareOf(g.value, draft.software)!)
const node = computed(() => nodes.find((n) => n.id === draft.node) ?? { name: 'the node', where: '' })
const address = computed(() => (g.value.port ? `Next free port on ${node.value.name}` : 'No address needed'))
const cores = (n: number) => `${n} ${n === 1 ? 'core' : 'cores'}`

const extras = computed(() => {
  const out = [draft.start ? 'Starts when ready' : 'Stays off']
  if (draft.backup) out.push('nightly backups')
  return out.join(', ').replace(/^./, (c) => c.toUpperCase())
})

const rows = computed(() => [
  { k: 'Game', v: `${gameLabel(g.value)}, ${softwareLabel(sw.value, draft.version)}`, step: 0 },
  { k: 'Folder', v: draft.folder || 'No folder', step: 2 },
  { k: 'Resources', v: `${draft.memory} GB, ${cores(draft.cpu)}, ${draft.disk} GB disk`, step: 3 },
  { k: 'Node', v: [node.value.name, node.value.where].filter(Boolean).join(', '), step: 3 },
  { k: 'Address', v: address.value, mono: false, step: 4 },
  { k: 'Extras', v: extras.value, step: 5 },
])

type Task = { label: string; detail?: string; run: (ctx: { id: string }) => Promise<void> }
const stopped = { stop: false }
const soft = (title: string, p: Promise<unknown>) => p.then(() => {}).catch((e) => toast({ title, body: message(e), tone: 'bad' }, 6000))
const tasks = computed<Task[]>(() => {
  const t: Task[] = [
    {
      label: `Reserving room on ${node.value.name}`,
      detail: `${draft.memory} GB, ${cores(draft.cpu)}`,
      run: async (ctx) => {
        ctx.id = (await createServer(draft)).id
        if (draft.folder.trim()) await soft('Could not put it in the folder', api.put(`/servers/${ctx.id}/place`, { folder: draft.folder.trim(), tags: [], pinned: false }))
      },
    },
    {
      label: `Installing ${sw.value.name}`,
      detail: templateFor(draft.game, draft.software)?.name,
      run: async (ctx) => {
        if (!(await waitInstalled(ctx.id, stopped))) toast({ title: 'Still installing', body: 'It keeps going on the node. Watch it in the console.', tone: 'info' })
      },
    },
  ]
  if (g.value.eula && draft.eula) t.push({ label: 'Accepting the EULA', run: (ctx) => soft('Could not write eula.txt', filesApi.write(ctx.id, '/eula.txt', 'eula=true\n')) })
  if (draft.backup)
    t.push({
      label: 'Scheduling nightly backups',
      run: (ctx) => soft('Could not add the nightly backup', api.post(`/servers/${ctx.id}/schedules`, { name: 'Nightly backup', cron: '0 4 * * *', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', enabled: true, onlyWhenOnline: false, steps: [{ action: 'backup', payload: '', delaySecs: 0, continueOnFailure: false }] })),
    })
  if (draft.start) t.push({ label: g.value.id === 'minecraft' ? 'First start, making the world' : 'First start', run: (ctx) => soft('Could not start it', serverApi.power(ctx.id, 'start')) })
  return t
})

async function run() {
  at.value = 0
  const ctx = { id: '' }
  const list = tasks.value
  try {
    for (let i = 0; i < list.length && !stopped.stop; i++) {
      at.value = i
      await list[i]!.run(ctx)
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

const at = ref(draft.phase === 'edit' ? -1 : 0)
let land: ReturnType<typeof setTimeout> | undefined

watch(
  () => draft.phase,
  (p) => p === 'installing' && at.value < 0 && run(),
  { immediate: true },
)
onBeforeUnmount(() => {
  stopped.stop = true
  clearTimeout(land)
})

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
          <span v-if="t.detail" class="num hidden max-w-[45%] shrink-0 truncate font-mono text-[11.5px] text-ink-3 sm:block">{{ t.detail }}</span>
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

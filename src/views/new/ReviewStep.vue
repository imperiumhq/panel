<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Spin from '../../shell/ui/Spin.vue'
import { pickServer } from '../../lib/app/data'
import { gameLabel, gameOf, needsPort, nodes } from '../../lib/app/games'
import { draft, resetDraft } from '../../lib/app/newserver'
import { openServer } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { api, message } from '../../lib/api/client'
import { chosen, createServer, waitInstalled } from '../../lib/api/create'
import { demo } from '../../lib/api/demo'
import { backupsHere } from '../../lib/api/limits'
import { loadServers } from '../../lib/api/sync'

const emit = defineEmits<{ jump: [i: number] }>()
const g = computed(() => gameOf(draft.game)!)
const sw = computed(() => chosen(draft))
const node = computed(() => nodes.find((n) => n.id === draft.node) ?? { name: 'the node', where: '' })
const address = computed(() => (needsPort(g.value) ? `Next free port on ${node.value.name}` : 'No address needed'))
const cores = (n: number) => `${n} ${n === 1 ? 'core' : 'cores'}`

const extras = computed(() => {
  const out = [draft.start ? 'Starts when ready' : 'Stays off']
  if (draft.backup && backupsHere.value) out.push('nightly backups')
  return out.join(', ').replace(/^./, (c) => c.toUpperCase())
})

const rows = computed(() => [
  { k: 'Game', v: [gameLabel(g.value), sw.value?.name].filter((x, i, all) => x && all.indexOf(x) === i).join(', '), step: 0 },
  { k: 'Folder', v: draft.folder || 'No folder', step: 2 },
  { k: 'Resources', v: `${draft.memory} GB, ${cores(draft.cpu)}, ${draft.disk} GB disk`, step: 3 },
  { k: 'Node', v: [node.value.name, node.value.where].filter(Boolean).join(', '), step: 3 },
  { k: 'Address', v: address.value, mono: false, step: 4 },
  { k: 'Extras', v: extras.value, step: 5 },
])

type Task = { label: string; detail?: string; run: (ctx: { id: string; slow: boolean }) => Promise<void> }
const stopped = { stop: false }
const soft = (title: string, p: Promise<unknown>) => p.then(() => {}).catch((e) => toast({ title, body: message(e), tone: 'bad' }, 6000))
const tasks = computed<Task[]>(() => {
  return [
    {
      label: `Reserving room on ${node.value.name}`,
      detail: `${draft.memory} GB, ${cores(draft.cpu)}`,
      run: async (ctx) => {
        const { icon } = draft
        const folder = draft.folder.trim()
        ctx.id = (await createServer(draft, !!g.value.eula && draft.eula)).id
        if (icon && !demo.on) await soft('Could not save the picture', api.patch(`/servers/${ctx.id}/settings`, { icon }))
        if (folder) await soft('Could not put it in the folder', api.put(`/servers/${ctx.id}/place`, { folder, tags: [], pinned: false }))
      },
    },
    {
      label: `Installing ${sw.value?.name ?? gameLabel(g.value)}`,
      run: async (ctx) => {
        ctx.slow = !(await waitInstalled(ctx.id, stopped))
        if (ctx.slow && !stopped.stop) toast({ title: 'Still installing', body: 'It keeps going on the node. Watch it in the console.', tone: 'info' })
      },
    },
  ]
})

async function run() {
  at.value = 0
  const ctx = { id: '', slow: false }
  const list = tasks.value
  const name = draft.name.trim()
  const open = () => {
    resetDraft()
    pickServer(ctx.id)
    openServer()
  }
  try {
    for (let i = 0; i < list.length && !stopped.stop; i++) {
      at.value = i
      await list[i]!.run(ctx)
    }
  } catch (e) {
    if (!stopped.stop || !ctx.id) toast({ title: ctx.id ? `${name} is not ready` : 'Could not create the server', body: message(e), tone: 'bad' }, 7000)
    if (!ctx.id) {
      at.value = -1
      draft.phase = 'edit'
      return
    }
    await loadServers().catch(() => {})
    if (!stopped.stop) open()
    return
  }
  if (stopped.stop) {
    if (at.value === 0) resetDraft()
    return void loadServers().catch(() => {})
  }
  at.value = list.length
  draft.phase = 'done'
  await loadServers().catch(() => {})
  if (stopped.stop) return
  land = setTimeout(() => {
    if (!ctx.slow) toast({ title: `${name} is ready`, body: draft.start ? 'It is starting now.' : 'Start it from the overview.' })
    open()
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
  if (draft.phase !== 'edit' && at.value > 0) resetDraft()
})

</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <div class="flex items-center gap-3.5">
      <ServerIcon :game="draft.game" :loader="draft.software" :src="draft.icon" :size="40" />
      <div class="min-w-0 flex-1">
        <div class="truncate text-[15px] font-semibold tracking-[-0.015em]">{{ draft.name }}</div>
        <div class="truncate text-[12.5px] text-ink-3">{{ draft.desc || sw?.name }}</div>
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
    <p v-else class="text-[12.5px] leading-[18px] text-ink-2">{{ at > 0 ? `You can close this page. ${draft.start ? 'It installs and starts by itself.' : 'It installs by itself.'}` : 'One moment.' }}</p>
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

<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { latestDaemon, nodes, panel, releases, updateHistory } from '../../../lib/admin/data'

const panelRel = computed(() => releases.filter((r) => r.kind === 'panel'))
const daemonRel = computed(() => releases.find((r) => r.kind === 'daemon'))
const behind = computed(() => panel.version !== panel.latest)
const noteIcon = { new: 'plus', fix: 'check', change: 'swap' } as const
const noteText = { new: 'New', fix: 'Fixed', change: 'Changed' }

const state = ref<'idle' | 'confirm' | 'running' | 'done' | 'rolling'>('idle')
const log = ref<{ t: string; s: string; tone?: 'good' | 'warn' }[]>([])
const pct = ref(0)
const box = ref<HTMLDivElement>()
const from = ref(panel.version)
let timers: ReturnType<typeof setTimeout>[] = []
onBeforeUnmount(() => timers.forEach(clearTimeout))

const steps = (to: string): [number, string, ('good' | 'warn')?][] => [
  [400, `Downloading Imperium ${to}`],
  [900, 'Checked the signature'],
  [600, 'Backed up the database to /var/lib/imperium/pre-update.sql.gz'],
  [700, 'Turned on maintenance mode. People see a short notice'],
  [1100, 'Running 4 database migrations'],
  [500, '  2026_12_10_template_store ... done'],
  [400, '  2026_12_12_announcement_targets ... done'],
  [500, '  2026_12_14_server_moves ... done'],
  [400, '  2026_12_15_audit_retention ... done'],
  [800, 'Building the web app'],
  [600, 'Restarting the panel'],
  [700, 'Health check passed', 'good'],
  [300, 'Turned off maintenance mode'],
]
function stamp() {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
function run(list: [number, string, ('good' | 'warn')?][], finish: () => void) {
  let t = 0
  log.value = []
  pct.value = 0
  list.forEach(([ms, s, tone], i) => {
    t += ms
    timers.push(
      setTimeout(() => {
        log.value.push({ t: stamp(), s, tone })
        pct.value = Math.round(((i + 1) / list.length) * 100)
        nextTick(() => box.value?.scrollTo({ top: box.value.scrollHeight, behavior: 'smooth' }))
        if (i === list.length - 1) finish()
      }, t),
    )
  })
}
function update() {
  from.value = panel.version
  state.value = 'running'
  const to = panel.latest
  run(steps(to), () => {
    panel.version = to
    state.value = 'done'
    updateHistory.unshift({ id: Date.now(), what: 'Panel', from: from.value, to, at: 'Just now', by: 'luckyz', ok: true, took: '8 s' })
    toast({ title: `Updated to ${to}`, body: 'Everyone gets the new version on their next page load.' })
  })
}
function rollback() {
  state.value = 'rolling'
  const to = from.value
  run(
    [
      [500, 'Turned on maintenance mode'],
      [900, 'Restored the database from pre-update.sql.gz'],
      [800, `Switched back to ${to}`],
      [600, 'Restarting the panel'],
      [600, 'Health check passed', 'good'],
      [300, 'Turned off maintenance mode'],
    ],
    () => {
      const was = panel.version
      panel.version = to
      state.value = 'idle'
      updateHistory.unshift({ id: Date.now(), what: 'Panel', from: was, to, at: 'Just now', by: 'luckyz', ok: true, took: '4 s', rolled: true })
      toast({ title: `Rolled back to ${to}`, tone: 'info' })
    },
  )
}

const old = computed(() => nodes.filter((n) => n.daemon !== latestDaemon))
const updatingNode = ref<Record<string, boolean>>({})
function updateNode(id: string) {
  const n = nodes.find((x) => x.id === id)
  if (!n || n.status === 'offline') return
  updatingNode.value[id] = true
  const was = n.status
  n.status = 'updating'
  timers.push(
    setTimeout(() => {
      const fromV = n.daemon
      n.daemon = latestDaemon
      n.status = was
      updatingNode.value[id] = false
      updateHistory.unshift({ id: Date.now() + Math.random(), what: n.name, from: fromV, to: latestDaemon, at: 'Just now', by: 'luckyz', ok: true, took: '11 s' })
      toast({ title: `${n.name} is on ${latestDaemon}`, body: 'Servers kept running.' })
    }, 2400),
  )
}
function updateAll() {
  old.value.filter((n) => n.status !== 'offline').forEach((n, i) => timers.push(setTimeout(() => updateNode(n.id), i * 500)))
}

const windows = [
  { value: 'sun-04', label: 'Sundays at 04:00' },
  { value: 'daily-04', label: 'Every day at 04:00' },
  { value: 'any', label: 'As soon as one is out' },
]
</script>

<template>
  <div>
    <PageHead title="Updates" body="Keep the panel and the daemon on every node current. The panel backs itself up before each update, so you can go back." />

    <Loaded id="admin-updates">
      <template #skeleton>
        <div class="grid gap-4"><div class="sheet p-5"><Bone class="h-4 w-40" /><Bone class="mt-3 h-3 w-72" /><div class="mt-6 grid gap-3"><Bone v-for="i in 5" :key="i" class="h-3 w-2/3" /></div></div><div class="sheet h-[220px]" /><div class="sheet h-[260px]" /></div>
      </template>

      <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Panel flush>
          <div class="flex flex-wrap items-start gap-4 px-5 py-5">
            <div class="min-w-0 flex-1">
              <div class="text-[12.5px] text-ink-3">Panel</div>
              <div class="mt-1 flex items-baseline gap-3">
                <span class="num text-[26px] font-semibold tracking-[-0.03em]">{{ panel.version }}</span>
                <span v-if="behind && state !== 'done'" class="flex items-center gap-1.5 text-[13px] text-ink-2"><Ico name="arrowright" class="text-[13px] text-ink-3" /><span class="num font-medium text-accent">{{ panel.latest }}</span> is out</span>
                <span v-else class="flex items-center gap-1.5 text-[13px] text-ink-2"><Ico name="check" class="text-[13px] text-good" />Up to date</span>
              </div>
              <div class="mt-1 text-[12px] text-ink-3">Checked {{ panel.checked }} min ago · {{ panel.channel === 'stable' ? 'Stable' : 'Beta' }} channel</div>
            </div>
            <div class="flex gap-2">
              <button v-if="state === 'done'" class="btn btn-quiet" @click="rollback"><Ico name="undo" class="text-[14px]" />Roll back to {{ from }}</button>
              <button v-if="behind || state === 'running'" class="btn btn-primary" :disabled="state === 'running' || state === 'rolling'" @click="state = 'confirm'"><Spin v-if="state === 'running'" /><Ico v-else name="update" class="text-[15px]" />{{ state === 'running' ? 'Updating' : `Update to ${panel.latest}` }}</button>
            </div>
          </div>

          <Transition name="tab">
            <div v-if="log.length || state === 'running' || state === 'rolling'" class="border-t border-line">
              <div class="flex items-center gap-3 px-5 pt-3 text-[12.5px]">
                <span class="font-medium">{{ state === 'rolling' ? 'Rolling back' : state === 'running' ? 'Updating' : state === 'done' ? 'Done' : 'Finished' }}</span>
                <span class="num text-ink-3">{{ pct }}%</span>
                <div class="h-1 flex-1 overflow-hidden rounded-full well-fill"><span class="block h-full rounded-full transition-[width] duration-300" :class="state === 'rolling' ? 'bg-warn' : 'bg-accent'" :style="{ width: `${pct}%` }" /></div>
              </div>
              <div ref="box" class="scroll-thin mx-5 my-3 h-[200px] overflow-y-auto rounded-[var(--r-inner)] bg-ground px-3.5 py-2.5 font-mono text-[12px] leading-[20px] shadow-[inset_0_0_0_1px_var(--color-line)]">
                <TransitionGroup name="line">
                  <div v-for="(l, i) in log" :key="i" class="flex gap-3 whitespace-pre-wrap"><span class="shrink-0 text-ink-3">{{ l.t }}</span><span :class="l.tone === 'good' ? 'text-good' : l.tone === 'warn' ? 'text-warn' : 'text-ink-2'">{{ l.s }}</span></div>
                </TransitionGroup>
                <div v-if="state === 'running' || state === 'rolling'" class="flex items-center gap-2 text-ink-3"><Spin :size="11" />working</div>
              </div>
            </div>
          </Transition>

          <div class="border-t border-line px-5 py-4">
            <div class="mb-3 text-[13px] font-semibold tracking-[-0.01em]">What’s new</div>
            <div v-for="r in panelRel" :key="r.version" class="grid gap-2 py-2 sm:grid-cols-[110px_minmax(0,1fr)]">
              <div><div class="num text-[13px] font-medium" :class="r.version === panel.version && 'text-ink-2'">{{ r.version }}</div><div class="text-[12px] text-ink-3">{{ r.date }}</div></div>
              <ul class="grid gap-1.5">
                <li v-for="n in r.notes" :key="n.s" class="flex items-start gap-2.5 text-[12.5px] leading-[18px]">
                  <Ico :name="noteIcon[n.t]" class="mt-0.5 shrink-0 text-[12px]" :class="n.t === 'new' ? 'text-accent' : n.t === 'fix' ? 'text-good' : 'text-ink-3'" />
                  <span><span class="text-ink-3">{{ noteText[n.t] }}.</span>{{ ' ' + n.s }}</span>
                </li>
              </ul>
            </div>
          </div>
        </Panel>

        <Panel flush>
          <template #head><h2 class="h2">Daemon</h2><span class="text-[12.5px] text-ink-3">Newest is <span class="num font-medium text-ink">{{ latestDaemon }}</span></span></template>
          <template #actions><button class="btn btn-quiet" :disabled="!old.some((n) => n.status !== 'offline')" @click="updateAll"><Ico name="update" class="text-[14px]" />Update all</button></template>
          <div v-for="n in nodes" :key="n.id" class="flex items-center gap-4 border-b border-line px-4 py-2.5 last:border-b-0">
            <StateIcon :tone="n.status === 'offline' ? 'bg-bad' : n.status === 'updating' ? 'animate-pulse bg-accent' : 'bg-good'" />
            <button class="min-w-0 flex-1 truncate text-left text-[13px] font-medium hover:underline" @click="go(`admin/nodes/${n.id}`)">{{ n.name }}</button>
            <span class="num w-16 font-mono text-[12px]" :class="n.daemon === latestDaemon ? 'text-ink-3' : 'text-warn'">{{ n.daemon }}</span>
            <span class="w-28 text-right">
              <span v-if="updatingNode[n.id]" class="inline-flex items-center gap-1.5 text-[12.5px] text-ink-2"><Spin :size="11" />Updating</span>
              <span v-else-if="n.daemon === latestDaemon" class="inline-flex items-center gap-1.5 text-[12.5px] text-ink-3"><Ico name="check" class="text-[12px]" />Current</span>
              <span v-else-if="n.status === 'offline'" class="text-[12.5px] text-ink-3">Offline</span>
              <button v-else class="btn btn-quiet h-7" @click="updateNode(n.id)">Update</button>
            </span>
          </div>
          <template #foot><span class="pl-2 text-[12px] text-ink-3">{{ daemonRel?.notes.map((x) => x.s).join('. ') }}. Servers keep running while it updates.</span></template>
        </Panel>

        <Panel flush>
          <template #head><h2 class="h2">Automatic updates</h2></template>
          <div class="divide-y divide-line">
            <Row label="Channel" hint="Beta gets features a week or two early."><Seg v-model="panel.channel" size="md" :options="[{ id: 'stable', label: 'Stable' }, { id: 'beta', label: 'Beta' }]" /></Row>
            <Row label="Update on its own" hint="Panel and daemons, in the window below. Fails safe: a bad update rolls itself back.">
              <div class="flex flex-wrap items-center gap-3"><Toggle v-model="panel.auto" /><Select v-model="panel.window" class="h-9 w-[220px]" :class="!panel.auto && 'pointer-events-none opacity-45'" :options="windows" /></div>
            </Row>
          </div>
        </Panel>

        <Panel flush>
          <template #head><h2 class="h2">History</h2></template>
          <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-3" style="--cols: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 90px 100px"><span>What</span><span>Version</span><span>When</span><span>Took</span><span>Result</span></div>
          <TransitionGroup name="arow" tag="div">
            <div v-for="h in updateHistory" :key="h.id" class="arow items-center gap-4 border-b border-line px-4 py-2.5 text-[12.5px] last:border-b-0" style="--cols: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 90px 100px">
              <span class="min-w-0 truncate font-medium">{{ h.what }}</span>
              <span class="num font-mono text-[12px] text-ink-2 max-md:hidden">{{ h.from }} → {{ h.to }}</span>
              <span class="min-w-0 truncate text-ink-2 max-md:hidden">{{ h.at }} · {{ h.by }}</span>
              <span class="text-ink-3 max-md:hidden">{{ h.took }}</span>
              <span class="flex items-center gap-1.5" :class="h.ok && !h.rolled ? 'text-ink-2' : h.rolled && h.ok ? 'text-ink-2' : 'text-bad'">
                <Ico :name="!h.ok ? 'warning' : h.rolled ? 'undo' : 'check'" class="text-[12px]" :class="!h.ok ? 'text-bad' : h.rolled ? 'text-warn' : 'text-good'" />{{ !h.ok ? 'Rolled back' : h.rolled ? 'Went back' : 'Done' }}
              </span>
            </div>
          </TransitionGroup>
        </Panel>
      </div>
    </Loaded>

    <Dialog v-if="state === 'confirm'" :title="`Update to ${panel.latest}?`" body="The panel goes into maintenance mode for under a minute. Servers keep running and nobody gets disconnected from their game." :width="460" @close="state = 'idle'">
      <ul class="grid gap-2 text-[12.5px] text-ink-2">
        <li class="flex items-center gap-2.5"><Ico name="check" class="text-[13px] text-good" />The database is backed up first</li>
        <li class="flex items-center gap-2.5"><Ico name="check" class="text-[13px] text-good" />You can roll back from this page</li>
        <li class="flex items-center gap-2.5"><Ico name="check" class="text-[13px] text-good" />4 database changes, all reversible</li>
      </ul>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="state = 'idle'">Not now</button>
        <button class="btn btn-primary ml-auto h-8" @click="update"><Ico name="update" class="text-[14px]" />Update now</button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.2s var(--ease-out-soft),
    transform 0.28s var(--ease-out-soft);
}
.tab-enter-from,
.tab-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
.line-enter-active {
  transition:
    opacity 0.22s var(--ease-out-soft),
    transform 0.22s var(--ease-out-soft);
}
.line-enter-from {
  opacity: 0;
  transform: translateX(-4px);
}
</style>

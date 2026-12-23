<script setup lang="ts">
import Rows from '../components/skel/Rows.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import Ico, { type IconRole } from '../components/Ico.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Toggle from '../components/ui/Toggle.vue'
import Select from '../components/ui/Select.vue'
import TimePicker from '../components/ui/TimePicker.vue'
import { toast } from '../lib/toast'
import { message, titleFor } from '../lib/api/client'
import type { ScheduleRun } from '../lib/api/contract'
import { onBack } from '../lib/api/health'
import { can } from '../lib/api/settings'
import { currentId } from '../lib/app/data'
import { limits } from '../lib/runtime'
import { localZone, problem, schedulesApi, toBody, toTask, type Step, type StepKind, type Task, type When } from '../lib/api/automation'

const server = currentId.value

let sid = 100
const step = (kind: StepKind, value = ''): Step => ({ id: sid++, kind, value })

const tasks = reactive<Task[]>([])

const kinds: Record<StepKind, { label: string; icon: IconRole; hint: string }> = {
  say: { label: 'Say to everyone', icon: 'message', hint: 'Shown in chat' },
  command: { label: 'Run a command', icon: 'console', hint: 'Without the slash' },
  wait: { label: 'Wait', icon: 'hourglass', hint: 'Seconds' },
  backup: { label: 'Back up', icon: 'backups', hint: 'Waits until it finishes' },
  restart: { label: 'Restart', icon: 'restart', hint: 'Stops and starts the server' },
  power: { label: 'Start or stop', icon: 'play', hint: 'Turns the server on or off' },
  files: { label: 'Delete files', icon: 'trash', hint: 'One path on each line' },
}

const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const selId = ref(0)
const sel = computed(() => tasks.find((t) => t.id === selId.value)!)
const loading = ref(true)
const loadError = ref('')
const saved = new Map<number, string>()
const saving = reactive<Record<number, 'saving' | 'error' | ''>>({})
const timers = new Map<number, ReturnType<typeof setTimeout>>()
const fail = (title: string) => (e: unknown) => toast({ title: titleFor(e, title), body: message(e), tone: 'bad' }, 5200)
const snap = (t: Task) => JSON.stringify(toBody(t))

async function load() {
  const id = server
  loading.value = true
  loadError.value = ''
  try {
    const list = (await schedulesApi.list(id)).map(toTask)
    saved.clear()
    list.forEach((t) => saved.set(t.id, snap(t)))
    tasks.splice(0, tasks.length, ...list)
    if (!tasks.some((t) => t.id === selId.value)) selId.value = tasks[0]?.id ?? 0
  } catch (e) {
    tasks.splice(0, tasks.length)
    loadError.value = message(e)
  } finally {
    loading.value = false
  }
}

async function push(t: Task) {
  const body = toBody(t)
  saving[t.id] = 'saving'
  try {
    const r = toTask(await schedulesApi.update(server, t.id, body), tasks.indexOf(t))
    saved.set(t.id, JSON.stringify(body))
    Object.assign(t, { next: r.next, paused: r.paused })
    saving[t.id] = ''
  } catch (e) {
    saving[t.id] = 'error'
    fail(`Could not save ${t.name}`)(e)
  }
}

load()
watch(
  tasks,
  () => {
    for (const t of tasks) {
      if (!saved.has(t.id) || saved.get(t.id) === snap(t) || problem(t)) continue
      clearTimeout(timers.get(t.id))
      timers.set(
        t.id,
        setTimeout(() => {
          timers.delete(t.id)
          push(t)
        }, 700),
      )
    }
  },
  { deep: true },
)
onBeforeUnmount(() => {
  for (const [id, timer] of timers) {
    clearTimeout(timer)
    const t = tasks.find((x) => x.id === id)
    if (t && !problem(t)) push(t)
  }
  timers.clear()
})
watch(
  () => [selId.value, JSON.stringify(sel.value?.when)] as const,
  (now, was) => {
    if (was && now[0] === was[0] && now[1] !== was[1] && sel.value?.cron) sel.value.cron = undefined
  },
)

const footNote = computed(() => {
  if (!sel.value) return 'Saved as you go'
  const p = problem(sel.value)
  if (p) return `Not saved yet. ${p}.`
  return saving[sel.value.id] === 'saving' ? 'Saving' : saving[sel.value.id] === 'error' ? 'Not saved. Try another change.' : 'Saved as you go'
})
const running = ref<{ id: number; at: number } | null>(null)
const now = ref(new Date())
const clock = setInterval(() => (now.value = new Date()), 30_000)
onBeforeUnmount(() => clearInterval(clock))

const nowMin = computed(() => now.value.getHours() * 60 + now.value.getMinutes())
const toMin = (at: string) => {
  const [h, m] = at.split(':').map(Number)
  return h * 60 + (m || 0)
}
const todayIdx = computed(() => (now.value.getDay() + 6) % 7)

function firesToday(t: Task) {
  if (t.cron) {
    const d = t.next ? new Date(t.next) : null
    return d && d.toDateString() === now.value.toDateString() ? [d.getHours() * 60 + d.getMinutes()] : []
  }
  if (t.when.mode === 'every') {
    const out: number[] = []
    for (let m = toMin(t.when.at) % (t.when.hours * 60); m < 1440; m += t.when.hours * 60) out.push(m)
    return out
  }
  if (t.when.mode === 'weekly' && !t.when.days.includes(todayIdx.value)) return []
  return [toMin(t.when.at)]
}

const unsaved = (t: Task) => saved.get(t.id) !== snap(t)

function nextRun(t: Task) {
  if (!t.on || t.paused) return 'Paused'
  if (unsaved(t) || saving[t.id] === 'saving') return 'Once it is saved'
  if (!t.next) return 'Never'
  const at = new Date(t.next)
  const diff = Math.round((at.getTime() - now.value.getTime()) / 60_000)
  if (diff < 1) return 'Any moment now'
  if (diff < 60) return `in ${diff} min`
  if (diff < 1440) return `in ${Math.floor(diff / 60)}h ${diff % 60}m`
  return at.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })
}

const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

function human(w: When, cron?: string) {
  if (cron) return `Custom: ${cron}`
  if (w.mode === 'every') return w.hours === 1 ? 'Every hour' : `Every ${w.hours} hours`
  if (w.mode === 'daily') return `Every day at ${w.at}`
  if (!w.days.length) return 'Pick some days'
  const d = [...w.days].sort()
  const names = d.length === 2 && d[0] === 5 && d[1] === 6 ? 'Weekends' : d.length === 5 && d.every((x) => x < 5) ? 'Weekdays' : d.map((x) => dayNames[x]).join(', ')
  return `${names} at ${w.at}`
}

function ago(m: number) {
  if (m < 60) return `${m} min ago`
  if (m < 2880) return `${Math.floor(m / 60)}h ago`
  return `${Math.floor(m / 1440)} days ago`
}

const runs = ref<ScheduleRun[] | null>(null)
const runsErr = ref('')
async function loadRuns() {
  const id = selId.value
  if (!id) return
  runsErr.value = ''
  try {
    const r = await schedulesApi.runs(server, id)
    if (selId.value === id) runs.value = r.items
  } catch (e) {
    if (selId.value === id) runsErr.value = message(e)
  }
}
watch(selId, () => ((runs.value = null), loadRuns()))

let away = false
onBeforeUnmount(() => (away = true))
async function settle() {
  if (away) return
  const fresh = await schedulesApi.list(server).catch(() => null)
  fresh?.map(toTask).forEach((n) => {
    const t = tasks.find((x) => x.id === n.id)
    if (t) Object.assign(t, { last: n.last, next: n.next, waiting: n.waiting, paused: n.paused })
  })
  void loadRuns()
}
const refresher = setInterval(() => document.visibilityState === 'visible' && tasks.length && settle(), 60_000)
onBeforeUnmount(() => clearInterval(refresher))
onBack(() => (loadError.value ? load() : settle()))

const mayWrite = computed(() => can('schedules.write'))
const mayRun = computed(() => can('schedules.run'))

async function runNow(t: Task) {
  if (running.value) return
  running.value = { id: t.id, at: 0 }
  try {
    const r = toTask(await schedulesApi.run(server, t.id), tasks.indexOf(t))
    t.last = r.last
    setTimeout(settle, 8000)
    toast({ title: `${t.name} is running`, body: 'The node runs the steps now. Watch the console for what they do.' })
  } catch (e) {
    fail(`Could not run ${t.name}`)(e)
  } finally {
    running.value = null
  }
}

function addStep(kind: StepKind) {
  sel.value.steps.push(step(kind, kind === 'wait' ? '30' : kind === 'power' ? 'start' : ''))
}

const addItems = computed<MenuItem[]>(() => (Object.keys(kinds) as StepKind[]).filter((k) => (k !== 'files' && (k !== 'backup' || makesBackups.value)) || sel.value?.steps.some((x) => x.kind === k)).map((k) => ({ label: kinds[k].label, icon: kinds[k].icon, run: () => addStep(k) })))

const makesBackups = computed(() => limits.backups > 0)
const starters = computed<{ id: string; label: string; hint: string; icon: IconRole; name: string; steps: () => Step[] }[]>(() => [
  { id: 'blank', label: 'Blank', hint: 'Add your own steps', icon: 'plus', name: 'New schedule', steps: () => [step('say', '')] },
  { id: 'restart', label: 'Restart with a warning', hint: makesBackups.value ? 'Warns players, backs up, restarts' : 'Warns players, then restarts', icon: 'restart', name: 'Restart', steps: () => [step('say', 'Restarting in 1 minute'), step('wait', '60'), ...(makesBackups.value ? [step('backup')] : []), step('restart')] },
  ...(makesBackups.value ? [{ id: 'backup', label: 'Backup', hint: 'Just a backup', icon: 'backups' as const, name: 'Backup', steps: () => [step('backup')] }] : []),
  { id: 'message', label: 'Message', hint: 'Says something in chat', icon: 'message', name: 'Announcement', steps: () => [step('say', '')] },
])

const making = ref(false)
const draft = reactive<{ name: string; start: string; when: When }>({ name: '', start: 'blank', when: { mode: 'daily', hours: 6, at: '12:00', days: [5, 6] } })
const draftStarter = computed(() => starters.value.find((x) => x.id === draft.start)!)

function newTask() {
  Object.assign(draft, { name: '', start: 'blank', when: { mode: 'daily', hours: 6, at: '12:00', days: [5, 6] } })
  making.value = true
}

function toggleDraftDay(d: number) {
  const i = draft.when.days.indexOf(d)
  if (i >= 0) draft.when.days.splice(i, 1)
  else draft.when.days.push(d)
}

async function createLive(t: Task, title: string) {
  try {
    const made = toTask(await schedulesApi.create(server, toBody(t)), tasks.length)
    made.steps = t.steps
    tasks.push(made)
    saved.set(made.id, snap(made))
    selId.value = made.id
    toast({ title })
    return true
  } catch (e) {
    fail('Could not make the schedule')(e)
    return false
  }
}

async function makeTask() {
  const name = draft.name.trim() || draftStarter.value.name
  const steps = draftStarter.value.steps()
  const t: Task = { id: 0, name, when: { ...draft.when, days: [...draft.when.days] }, steps: steps.map((x) => (x.kind === 'say' && !x.value ? { ...x, value: `${name} is starting` } : x)), on: true, color: '', tz: localZone() }
  if (await createLive(t, `${name} created`)) making.value = false
}

async function remove(t: Task) {
  try {
    await schedulesApi.remove(server, t.id)
    clearTimeout(timers.get(t.id))
    timers.delete(t.id)
    tasks.splice(tasks.indexOf(t), 1)
    saved.delete(t.id)
    if (selId.value === t.id) selId.value = tasks[0]?.id ?? 0
    toast({ title: `Deleted ${t.name}`, tone: 'info', action: { label: 'Undo', run: () => void createLive(t, `Put ${t.name} back`) } }, 6000)
  } catch (e) {
    fail(`Could not delete ${t.name}`)(e)
  }
}

function rowItems(t: Task): MenuItem[] {
  return [
    ...(mayRun.value ? [{ label: 'Run now', icon: 'play' as const, run: () => runNow(t) }] : []),
    ...(!mayWrite.value ? [] : [
    { label: 'Duplicate', icon: 'copy' as const, run: () => void createLive({ ...JSON.parse(JSON.stringify(t)), name: `${t.name} copy` }, 'Duplicated') },
    { sep: true, label: '' },
    { label: 'Delete', icon: 'trash' as const, danger: true, run: () => remove(t) },
    ]),
  ]
}

function toggleDay(d: number) {
  const s = sel.value.when.days
  const i = s.indexOf(d)
  if (i >= 0) s.splice(i, 1)
  else s.push(d)
}

const upcoming = computed(() => tasks.filter((t) => t.on && t.next && !unsaved(t)).sort((a, b) => a.next!.localeCompare(b.next!))[0])
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
    <div class="flex min-w-0 flex-col gap-4">
      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Schedules</h2>
          <span v-if="upcoming" class="num text-[12.5px] text-ink-2">Next is {{ upcoming.name }}, {{ nextRun(upcoming) }}</span>
        </template>
        <template #actions>
          <button v-if="mayWrite" class="btn btn-primary" @click="newTask"><Ico name="plus" class="text-[15px]" />New schedule</button>
        </template>

        <div class="grid grid-cols-[minmax(0,1fr)_auto_88px] md:grid-cols-[minmax(180px,1fr)_minmax(240px,1.6fr)_140px_88px] items-end border-b border-line px-4 pb-2 pt-2.5 text-[12px] text-ink-2">
          <span>Name</span>
          <span class="num relative hidden h-4 text-[11px] md:block">
            <span v-for="hr in [0, 6, 12, 18, 24]" :key="hr" class="absolute top-0" :class="hr === 0 ? '' : hr === 24 ? '-translate-x-full' : '-translate-x-1/2'" :style="{ left: `${(hr / 24) * 100}%` }">{{ String(hr % 24).padStart(2, '0') }}:00</span>
          </span>
          <span class="text-right">Next run</span>
          <span />
        </div>

        <div v-if="!loading && !tasks.length" class="px-4 py-10 text-center text-[13px] text-ink-2">
          <template v-if="loadError">{{ loadError }} <button class="ml-1 font-medium text-ink hover:text-accent" @click="load">Try again</button></template>
          <template v-else>No schedules yet. Make one to restart, back up or announce on a timer.</template>
        </div>
        <Loaded v-else :until="!loading || tasks.length > 0">
          <template #skeleton><Rows :n="4" tall /></template>
        <div class="divide-y divide-line">
          <div
            v-for="t in tasks"
            :key="t.id"
            class="group grid min-h-[60px] cursor-pointer grid-cols-[minmax(0,1fr)_auto_88px] md:grid-cols-[minmax(180px,1fr)_minmax(240px,1.6fr)_140px_88px] items-center px-4 transition-colors"
            :class="selId === t.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]'"
            @click="selId = t.id"
          >
            <div class="flex min-w-0 items-center gap-2.5 pr-4">
              <span class="size-2 shrink-0 rounded-[2px]" :style="{ background: t.on && !t.paused ? t.color : 'var(--color-edge)' }" />
              <div class="min-w-0">
                <div class="truncate text-[13px] font-medium" :class="!t.on && 'text-ink-2'">{{ t.name }}</div>
                <div class="truncate text-[12px] text-ink-2">{{ human(t.when, t.cron) }}</div>
              </div>
            </div>

            <div class="relative hidden h-full md:block">
              <i v-for="hr in [6, 12, 18]" :key="hr" class="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-line" :style="{ left: `${(hr / 24) * 100}%` }" />
              <span class="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line" />
              <span class="absolute inset-y-0 w-px bg-ink/70" :style="{ left: `${(nowMin / 1440) * 100}%` }" />
              <span
                v-for="m in firesToday(t)"
                :key="m"
                class="absolute top-1/2 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform group-hover:scale-110"
                :title="`${fmt(m)}${m < nowMin ? ', done' : ''}`"
                :style="{ left: `${(m / 1440) * 100}%`, background: !t.on || t.paused ? 'var(--color-edge)' : m < nowMin ? `color-mix(in srgb, ${t.color} 35%, var(--color-ground))` : t.color }"
              />
            </div>

            <div class="text-right">
              <div v-if="running?.id === t.id" class="flex items-center justify-end gap-2 text-[12.5px] text-ink-2">
                <span class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />Running
              </div>
              <template v-else>
                <div class="num text-[12.5px]" :class="t.on && !t.paused ? 'text-ink' : 'text-ink-2'">{{ nextRun(t) }}</div>
                <div v-if="t.last" class="num text-[12px]" :class="t.last.ok === false ? 'text-bad' : 'text-ink-2'" :title="t.last.error ?? undefined">{{ t.last.ok === false ? 'Failed' : 'Ran' }} {{ ago(t.last.ago) }}</div>
              </template>
            </div>

            <div class="flex items-center justify-end gap-1.5" @click.stop>
              <Toggle v-model="t.on" :disabled="!mayWrite" :aria-label="`${t.name} on`" />
              <Menu :items="rowItems(t)" />
            </div>
          </div>
        </div>
        </Loaded>
      </Panel>
    </div>

    <Panel v-if="sel" flush class="h-max xl:sticky xl:top-[76px]">
      <template #head>
        <input v-model="sel.name" class="-ml-1.5 min-w-0 flex-1 rounded-[6px] bg-transparent px-1.5 py-0.5 text-[13.5px] font-semibold tracking-[-0.01em] outline-none hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] focus:bg-ground focus:shadow-[0_0_0_1px_var(--color-accent),0_0_0_4px_var(--color-accent-tint)]" />
      </template>
      <p v-if="sel.paused" class="flex items-start gap-2 border-b border-line px-4 py-3 text-[12.5px] leading-[19px]"><Ico name="warning" class="mt-[3px] text-[14px] text-warn" /><span class="min-w-0">{{ sel.paused }}</span></p>
      <p v-if="sel.waiting" class="flex items-start gap-2 border-b border-line px-4 py-3 text-[12.5px] leading-[19px]"><Ico name="clock" class="mt-[3px] text-[14px] text-warn" /><span class="min-w-0">Not on the node yet. {{ sel.waiting }}</span></p>
      <div class="divide-y divide-line" :inert="!mayWrite">
        <div class="px-4 py-3.5">
          <div class="mb-2 text-[13px] font-medium">When</div>
          <Seg
            v-model="sel.when.mode"
            size="md"
            :options="[
              { id: 'every', label: 'Every few hours' },
              { id: 'daily', label: 'Every day' },
              { id: 'weekly', label: 'Some days' },
            ]"
          />
          <div v-if="sel.when.mode === 'every'" class="mt-3 flex items-center gap-2.5 text-[13px] text-ink-2">
            Every
            <Select v-model="sel.when.hours" mono class="w-[108px]" :options="[1, 2, 3, 4, 6, 8, 12].map((h) => ({ value: h, label: `${h} ${h === 1 ? 'hour' : 'hours'}` }))" />
            starting at
            <TimePicker v-model="sel.when.at" />
          </div>
          <template v-else>
            <div v-if="sel.when.mode === 'weekly'" data-rapid class="well-fill mt-3 grid grid-cols-7 gap-0.5 rounded-[calc(var(--r-ctl)+1px)] p-0.5">
              <button
                v-for="(d, i) in dayNames"
                :key="d"
                class="h-7 rounded-[calc(var(--r-ctl)-1px)] text-[12px] font-medium transition-[background-color,color,box-shadow]"
                :class="sel.when.days.includes(i) ? 'bg-ground text-ink shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ink)_9%,transparent),0_1px_2px_rgb(0_0_0/0.1)]' : 'text-ink-2 hover:text-ink'"
                @click="toggleDay(i)"
              >
                {{ d }}
              </button>
            </div>
            <div class="mt-3 flex items-center gap-2.5 text-[13px] text-ink-2">At <TimePicker v-model="sel.when.at" /> <span class="text-ink-2">{{ (sel.tz ?? localZone()).replace(/_/g, ' ') }}</span></div>
          </template>
          <div class="mt-3 text-[12px] text-ink-2">Next: <span class="num text-ink-2">{{ nextRun(sel) }}</span></div>
        </div>

        <div class="px-4 pb-4 pt-3.5">
          <div class="mb-2.5 flex items-center">
            <span class="text-[13px] font-medium">Steps</span>
            <span class="ml-2 text-[12px] text-ink-2">Run top to bottom</span>
          </div>
          <TransitionGroup name="row" tag="ol" class="relative">
            <li v-for="(s, i) in sel.steps" :key="s.id" class="group relative flex gap-3 pb-2.5 last:pb-0">
              <i v-if="i < sel.steps.length - 1" class="absolute left-[13px] top-7 h-[calc(100%-24px)] w-px bg-line" />
              <span
                class="relative z-[1] grid size-[27px] shrink-0 place-items-center rounded-full text-[13px] transition-colors"
                :class="
                  running?.id === sel.id && running.at === i
                    ? 'bg-accent text-white'
                    : running?.id === sel.id && running.at > i
                      ? 'bg-good text-white'
                      : 'bg-ground text-ink-2 shadow-[0_0_0_1px_var(--color-line)]'
                "
              >
                <Ico :name="running?.id === sel.id && running.at > i ? 'check' : kinds[s.kind].icon" />
              </span>
              <div class="min-w-0 flex-1 pt-[3px]">
                <div class="flex items-center gap-2">
                  <span class="text-[13px] font-medium">{{ kinds[s.kind].label }}</span>
                  <span class="text-[12px] text-ink-2">{{ kinds[s.kind].hint }}</span>
                  <button class="icon-btn ml-auto size-6" title="Remove step" aria-label="Remove step" @click="sel.steps.splice(i, 1)"><Ico name="close" class="text-[13px]" /></button>
                </div>
                <input v-if="s.kind === 'say'" v-model="s.value" placeholder="What should players read?" class="field mt-1.5 w-full" />
                <label v-else-if="s.kind === 'command'" class="field field-wrap mt-1.5 font-mono text-[12px]">
                  <span class="text-ink-2">/</span><input v-model="s.value" placeholder="time set day" />
                </label>
                <Select v-else-if="s.kind === 'power'" v-model="s.value" class="mt-1.5 w-full" :options="[{ value: 'start', label: 'Start' }, { value: 'stop', label: 'Stop' }, { value: 'kill', label: 'Force stop' }]" />
                <textarea v-else-if="s.kind === 'files'" v-model="s.value" rows="2" placeholder="logs/*.gz" spellcheck="false" class="field mt-1.5 block h-auto w-full resize-y py-2 font-mono text-[12px] leading-[18px]" />
                <div v-else-if="s.kind === 'wait'" class="mt-1.5 flex items-center gap-2 text-[12.5px] text-ink-2">
                  <input v-model="s.value" type="number" min="1" class="field num w-20 text-right" />
                  seconds
                </div>
              </div>
            </li>
          </TransitionGroup>
          <Menu :items="addItems" align="left" :width="220" class="mt-3">
            <template #default="{ toggle: tg }">
              <button class="btn btn-quiet h-8 w-full justify-center" @click.stop="tg"><Ico name="plus" class="text-[14px]" />Add a step</button>
            </template>
          </Menu>
        </div>
        <label class="flex cursor-pointer items-center gap-4 px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Only while the server runs</span>
            <span class="block text-[12px] text-ink-2">Skips it when the server is off</span>
          </span>
          <Toggle :model-value="!!sel.onlyOnline" aria-label="Only while the server runs" @update:model-value="sel.onlyOnline = $event" />
        </label>
      </div>
      <div class="border-t border-line px-4 py-3.5">
        <div class="mb-1.5 text-[13px] font-medium">Last runs</div>
        <p v-if="runsErr" class="text-[12.5px] leading-[19px]" role="alert">{{ runsErr }} <button class="font-medium underline underline-offset-2" @click="loadRuns">Try again</button></p>
        <p v-else-if="!runs" class="text-[12.5px] text-ink-2">Loading</p>
        <p v-else-if="!runs.length" class="text-[12.5px] text-ink-2">It has not run yet.</p>
        <ul v-else class="scroll-thin max-h-[196px] space-y-1.5 overflow-y-auto">
          <li v-for="r in runs" :key="r.id" class="flex items-start gap-2 text-[12.5px] leading-[18px]">
            <Ico :name="r.skipped ? 'pause' : !r.finishedAt ? 'clock' : r.ok ? 'check' : 'warning'" class="mt-[2px] text-[13px]" :class="r.skipped || !r.finishedAt ? 'text-ink-2' : r.ok ? 'text-good' : 'text-bad'" />
            <span class="min-w-0 flex-1 break-words">{{ r.skipped ? 'Skipped' : !r.finishedAt ? 'Running' : r.ok ? 'Done' : 'Failed' }}<span v-if="r.error" class="text-ink-2">. {{ r.error }}</span></span>
            <span class="num shrink-0 text-ink-2">{{ new Date(r.startedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }}</span>
          </li>
        </ul>
      </div>
      <template #foot>
        <span class="pl-2 text-[12px]" :class="sel && (problem(sel) || saving[sel.id] === 'error') ? 'text-warn' : 'text-ink-2'">{{ footNote }}</span>
        <button class="btn btn-quiet ml-auto h-8" :disabled="!!running || !mayRun || !!sel.paused" @click="runNow(sel)"><Ico name="play" class="text-[14px]" />Run now</button>
      </template>
    </Panel>
    <Modal v-if="making" title="New schedule" body="Name it and pick when it runs. You can change the steps after." :width="480" @close="making = false">
      <label class="mb-1.5 block text-[12.5px] font-medium">Name</label>
      <input v-model="draft.name" class="field w-full" :placeholder="draftStarter.name" maxlength="40" @keydown.enter="makeTask" />

      <div class="mb-1.5 mt-4 text-[12.5px] font-medium">Start from</div>
      <div class="grid grid-cols-2 gap-1.5">
        <button
          v-for="st in starters"
          :key="st.id"
          class="flex items-start gap-2.5 rounded-[var(--r-inner)] px-3 py-2.5 text-left transition-[box-shadow,background-color]"
          :class="draft.start === st.id ? 'bg-ground shadow-[0_0_0_1.5px_var(--color-accent)]' : 'shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface'"
          @click="draft.start = st.id"
        >
          <Ico :name="st.icon" class="mt-px shrink-0 text-[15px]" :class="draft.start === st.id ? 'text-accent' : 'text-ink-2'" />
          <span class="min-w-0">
            <span class="block text-[13px] font-medium">{{ st.label }}</span>
            <span class="block text-[12px] text-ink-2">{{ st.hint }}</span>
          </span>
        </button>
      </div>

      <div class="mb-1.5 mt-4 text-[12.5px] font-medium">When</div>
      <Seg
        v-model="draft.when.mode"
        size="md"
        :options="[
          { id: 'every', label: 'Every few hours' },
          { id: 'daily', label: 'Every day' },
          { id: 'weekly', label: 'Some days' },
        ]"
      />
      <div v-if="draft.when.mode === 'every'" class="mt-3 flex items-center gap-2.5 text-[13px] text-ink-2">
        Every
        <Select v-model="draft.when.hours" mono class="w-[108px]" :options="[1, 2, 3, 4, 6, 8, 12].map((h) => ({ value: h, label: `${h} ${h === 1 ? 'hour' : 'hours'}` }))" />
        starting at
        <TimePicker v-model="draft.when.at" />
      </div>
      <template v-else>
        <div v-if="draft.when.mode === 'weekly'" data-rapid class="well-fill mt-3 grid grid-cols-7 gap-0.5 rounded-[calc(var(--r-ctl)+1px)] p-0.5">
          <button
            v-for="(d, i) in dayNames"
            :key="d"
            class="h-7 rounded-[calc(var(--r-ctl)-1px)] text-[12px] font-medium transition-[background-color,color,box-shadow]"
            :class="draft.when.days.includes(i) ? 'bg-ground text-ink shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ink)_9%,transparent),0_1px_2px_rgb(0_0_0/0.1)]' : 'text-ink-2 hover:text-ink'"
            @click="toggleDraftDay(i)"
          >
            {{ d }}
          </button>
        </div>
        <div class="mt-3 flex items-center gap-2.5 text-[13px] text-ink-2">At <TimePicker v-model="draft.when.at" /> <span class="text-ink-2">{{ localZone().replace(/_/g, ' ') }}</span></div>
      </template>

      <template #foot>
        <button class="btn btn-quiet h-8" @click="making = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="draft.when.mode === 'weekly' && !draft.when.days.length" @click="makeTask"><Ico name="plus" class="text-[14px]" />Create schedule</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 0.22s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>

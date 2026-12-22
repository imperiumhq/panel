<script setup lang="ts">
import Rows from '../components/skel/Rows.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import Ico, { type IconRole } from '../components/Ico.vue'
import Empty from '../components/ui/Empty.vue'
import PlayerFace from '../components/ui/PlayerFace.vue'
import Logo from '../components/ui/Logo.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Select from '../components/ui/Select.vue'
import { initials, type Act, type ActKind } from '../lib/server'
import { activityState, loadActivity, wholeLog } from '../lib/api/activity'
import { message } from '../lib/api/client'
import { onBack } from '../lib/api/health'
import { current, currentId } from '../lib/app/data'
import { saveText } from '../lib/save'
import { toast } from '../lib/toast'
import Copy from '../components/cross/Copy.vue'

type Filter = 'all' | 'power' | 'files' | 'console' | 'players' | 'access'
const kind = ref<Filter>('all')
const who = ref('everyone')
const query = ref('')
const open = ref<number[]>([])
const activity = reactive<Act[]>([...activityState.items])
watch(() => activityState.items, (v) => activity.splice(0, activity.length, ...v))
loadActivity()
onBack(() => activityState.error && loadActivity())

const exported = ref<number | null>(null)
let left = false
onBeforeUnmount(() => (left = true))
async function exportAll() {
  if (exported.value !== null) return
  exported.value = 0
  const name = current().name.replace(/[^\w.-]+/g, '-')
  try {
    const csv = await wholeLog(currentId.value, (n) => (exported.value = n), () => left)
    if (!left) saveText(`${name}-activity-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv')
  } catch (e) {
    toast({ title: 'Could not export the log', body: message(e), tone: 'bad' }, 5200)
  } finally {
    exported.value = null
  }
}

const icons: Record<ActKind, IconRole> = { power: 'restart', files: 'file', console: 'console', backups: 'backups', users: 'users', settings: 'settings', players: 'players' }
const matchKind = (a: Act) => kind.value === 'all' || (kind.value === 'access' ? a.kind === 'users' || a.kind === 'settings' : kind.value === 'files' ? a.kind === 'files' || a.kind === 'backups' : a.kind === kind.value)

const people = computed(() => {
  const names = [...new Set(activity.map((a) => a.who))]
  return [
    { value: 'everyone', label: 'Everyone' },
    ...names.filter((n) => !activity.find((a) => a.who === n)?.player && n !== 'System').map((n) => ({ value: n, label: n, group: 'People with access' })),
    ...names.filter((n) => activity.find((a) => a.who === n)?.player).map((n) => ({ value: n, label: n, group: 'Players' })),
    { value: 'System', label: 'Imperium', hint: 'Schedules, backups and crash restarts', group: 'Automatic' },
  ]
})

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return activity.filter(
    (a) => matchKind(a) && (who.value === 'everyone' || a.who === who.value) && (!q || `${a.who} ${a.text} ${a.detail?.command ?? ''} ${a.detail?.lines?.map((l) => l.s).join(' ') ?? ''}`.toLowerCase().includes(q)),
  )
})

const now = new Date()
const when = (a: Act) => new Date(a.t)
const time = (a: Act) => when(a).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

const groups = computed(() => {
  const out: { name: string; items: Act[] }[] = []
  const midnight = new Date(now)
  midnight.setHours(0, 0, 0, 0)
  for (const a of shown.value) {
    const d = when(a)
    const diff = Math.floor((midnight.getTime() - d.getTime()) / 86_400_000) + 1
    const name = d >= midnight ? 'Today' : diff === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
    const g = out.find((x) => x.name === name)
    if (g) g.items.push(a)
    else out.push({ name, items: [a] })
  }
  return out
})

const toggle = (id: number) => (open.value = open.value.includes(id) ? open.value.filter((x) => x !== id) : [...open.value, id])

function parts(text: string) {
  const m = text.match(/^(.*?)((?:[\w-]+\/)+[\w.-]*|[\w.-]+\.(?:yml|jar|gz|log|json|properties))(.*)$/)
  return m ? { before: m[1], path: m[2], after: m[3] } : { before: text, path: '', after: '' }
}

const counts = computed(() => ({
  all: activity.length,
  power: activity.filter((a) => a.kind === 'power').length,
  files: activity.filter((a) => a.kind === 'files' || a.kind === 'backups').length,
  console: activity.filter((a) => a.kind === 'console').length,
  players: activity.filter((a) => a.kind === 'players').length,
  access: activity.filter((a) => a.kind === 'users' || a.kind === 'settings').length,
}))
</script>

<template>
  <Panel flush>
    <template #head>
      <Seg
        v-model="kind"
        :options="[
          { id: 'all', label: 'All', count: counts.all },
          { id: 'power', label: 'Power', count: counts.power },
          { id: 'files', label: 'Files', count: counts.files },
          { id: 'console', label: 'Commands', count: counts.console },
          { id: 'players', label: 'Players', count: counts.players },
          { id: 'access', label: 'Access', count: counts.access },
        ]"
      />
    </template>
    <template #actions>
      <Select v-model="who" class="w-[164px]" :menu-width="240" :options="people" />
      <label class="field field-wrap min-w-0 flex-1 text-ink-3 sm:w-52 sm:flex-none">
        <Ico name="search" class="text-[14px]" />
        <input v-model="query" placeholder="Search files, commands" class="text-ink placeholder:text-ink-3" />
      </label>
    </template>

    <Loaded :until="activity.length > 0 || !!activityState.error || (!activityState.loading && activityState.server === currentId)">
      <template #skeleton><Rows :n="8" /></template>
    <Empty v-if="activityState.error && !groups.length" title="Can't load activity" :body="activityState.error">
      <button class="btn btn-quiet" :disabled="activityState.loading" @click="loadActivity()"><Ico name="restart" class="text-[15px]" />Try again</button>
    </Empty>
    <Empty v-else-if="!groups.length" :title="query ? `Nothing matches “${query}”` : 'Nothing here yet'" :body="activityState.next ? 'Try another filter, or load older entries below.' : 'What people do on this server shows up here.'" />
    <div v-for="(g, gi) in groups" :key="g.name">
      <div class="flex items-baseline gap-2 border-b border-line px-4 pb-1.5 text-[12px] font-medium text-ink-3" :class="gi ? 'border-t pt-4' : 'pt-2.5'">
        {{ g.name }}
        <span class="num font-normal">{{ g.items.length }}</span>
      </div>
      <div class="divide-y divide-line">
        <div v-for="a in g.items" :key="a.id">
          <button class="group grid min-h-[52px] w-full grid-cols-[40px_18px_minmax(0,1fr)_auto] items-center gap-2.5 px-3.5 text-left sm:grid-cols-[48px_20px_minmax(0,1fr)_auto] sm:gap-3 sm:px-4 text-[13px] transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" :aria-expanded="a.detail ? open.includes(a.id) : undefined" @click="a.detail && toggle(a.id)">
            <span class="num font-mono text-[12px] text-ink-3">{{ time(a) }}</span>
            <Ico :name="icons[a.kind]" class="text-[15px] text-ink-3" />
            <span class="flex min-w-0 items-center gap-2.5">
              <PlayerFace v-if="a.player" :name="a.who" :size="22" />
              <span v-else-if="a.who === 'System'" class="grid size-[22px] shrink-0 place-items-center"><Logo :size="20" /></span>
              <span v-else class="grid size-[22px] shrink-0 place-items-center rounded-full well-fill text-[9.5px] font-semibold text-ink-2">{{ initials(a.who) }}</span>
              <span class="min-w-0 truncate">
                <span class="font-medium">{{ a.who === 'System' ? 'Imperium' : a.who }}</span>
                <span class="text-ink-2">{{ ' ' + parts(a.text).before }}</span><span v-if="parts(a.text).path" class="font-mono text-[12px] text-ink">{{ parts(a.text).path }}</span><span class="text-ink-2">{{ parts(a.text).after }}</span>
              </span>
            </span>
            <span class="flex items-center gap-3">
              <span v-if="a.ip" class="num hidden font-mono text-[11.5px] text-ink-3 lg:inline">{{ a.ip }}</span>
              <Ico v-if="a.detail" name="down" class="text-[14px] text-ink-3 transition-transform duration-300 ease-[var(--ease-out-soft)]" :class="open.includes(a.id) && 'rotate-180'" />
              <span v-else class="w-3.5" />
            </span>
          </button>
          <div class="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]" :class="open.includes(a.id) && a.detail ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
            <div class="overflow-hidden">
              <div v-if="a.detail" class="pb-4 pl-4 pr-4 sm:pl-[99px]">
                <div v-if="a.detail.lines" class="overflow-hidden rounded-[var(--r-inner)] bg-ground font-mono text-[12px] leading-[22px] shadow-[0_0_0_1px_var(--color-line)]">
                  <div v-if="a.kind === 'files' && a.detail.lines.some((l) => l.t === ' ')" class="flex h-9 items-center gap-2 border-b border-line px-3 text-[12px]">
                    <span class="text-ink-3">{{ parts(a.text).path.split('/').slice(0, -1).join('/') }}/</span><span class="-ml-2">{{ parts(a.text).path.split('/').at(-1) }}</span>
                    <span class="text-good">+{{ a.detail.lines.filter((l) => l.t === '+').length }}</span>
                    <span class="-ml-1 text-bad">−{{ a.detail.lines.filter((l) => l.t === '-').length }}</span>
                  </div>
                  <div class="py-1">
                    <div
                      v-for="(l, i) in a.detail.lines"
                      :key="i"
                      class="flex gap-3 px-3"
                      :class="l.t === '+' ? 'bg-[color-mix(in_srgb,var(--color-good)_10%,transparent)]' : l.t === '-' ? 'bg-[color-mix(in_srgb,var(--color-bad)_9%,transparent)]' : ''"
                    >
                      <span class="w-3 shrink-0 select-none" :class="l.t === '+' ? 'text-good' : l.t === '-' ? 'text-bad' : 'text-ink-3'">{{ l.t === ' ' ? '' : l.t === '-' ? '−' : '+' }}</span>
                      <span class="truncate whitespace-pre" :class="l.t === ' ' ? 'text-ink-3' : 'text-ink'">{{ l.s }}</span>
                    </div>
                  </div>
                </div>
                <div v-if="a.detail.command" class="flex items-center gap-2 rounded-[var(--r-inner)] bg-ground py-2 pl-3 pr-1.5 font-mono text-[12px] shadow-[0_0_0_1px_var(--color-line)]" :class="a.detail.lines && 'mt-2'">
                  <span class="text-ink-3">{{ a.kind === 'power' ? '!' : '/' }}</span>
                  <span class="min-w-0 flex-1 truncate" :class="a.kind === 'power' && 'text-bad'">{{ a.detail.command }}</span>
                  <Copy :text="a.detail.command" />
                </div>
                <div v-if="a.detail.meta || a.ip" class="mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-[12px]">
                  <span v-for="[k, v] in a.detail.meta ?? []" :key="k"><span class="text-ink-3">{{ k }}</span> <span class="num text-ink-2">{{ v }}</span></span>
                  <span v-if="a.ip"><span class="text-ink-3">From</span> <span class="num font-mono text-ink-2">{{ a.ip }}</span></span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <p v-if="activityState.error && groups.length" class="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 text-[12.5px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ activityState.error }}</span></p>
    </Loaded>
    <template #foot>
      <span class="num pl-2 text-[12px] text-ink-2">{{ activity.length }} {{ activity.length === 1 ? 'entry' : 'entries' }} loaded{{ activityState.next ? '' : ', that is everything' }}</span>
      <button v-if="activityState.next" class="btn btn-quiet ml-auto h-8" :disabled="activityState.loading" @click="loadActivity(true)">{{ activityState.loading ? 'Loading' : 'Load older' }}</button>
      <button class="btn btn-quiet h-8" :class="!activityState.next && 'ml-auto'" :disabled="exported !== null || !activity.length" @click="exportAll"><Ico name="download" class="text-[14px]" />{{ exported === null ? 'Export' : `Exporting ${exported}` }}</button>
    </template>
  </Panel>
</template>

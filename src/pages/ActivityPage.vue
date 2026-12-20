<script setup lang="ts">
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, reactive, ref, watch } from 'vue'
import Ico, { type IconRole } from '../components/Ico.vue'
import Empty from '../components/ui/Empty.vue'
import Head from '../components/ui/Head.vue'
import Logo from '../components/ui/Logo.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Select from '../components/ui/Select.vue'
import { activity as mockActivity, initials, type Act, type ActKind } from '../lib/server'
import { live } from '../lib/api/client'
import { activityState, loadActivity } from '../lib/api/activity'
import { toast } from '../lib/toast'

type Filter = 'all' | 'power' | 'files' | 'console' | 'players' | 'access'
const kind = ref<Filter>('all')
const who = ref('everyone')
const query = ref('')
const open = ref<number[]>(live ? [] : [1])
const activity = reactive<Act[]>(live ? activityState.items : mockActivity)
if (live) {
  watch(() => activityState.items, (v) => activity.splice(0, activity.length, ...v))
  loadActivity()
}

function boxH(a: Act) {
  const d = a.detail
  if (!d) return 0
  let h = 0
  if (d.lines) h += (a.kind === 'files' && d.lines.some((l) => l.t === ' ') ? 36 : 0) + 8 + d.lines.length * 22
  if (d.command) h += (d.lines ? 8 : 0) + 40
  return h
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
const when = (a: Act) => new Date(now.getTime() - a.at * 60_000)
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
      <label class="field field-wrap w-52 text-ink-3">
        <Ico name="search" class="text-[14px]" />
        <input v-model="query" placeholder="Search files, commands" class="text-ink placeholder:text-ink-3" />
      </label>
    </template>

    <Loaded id="srv-activity">
      <template #skeleton>
        <div v-for="(g, gi) in groups" :key="g.name">
          <div class="flex items-baseline gap-2 border-b border-line px-4 pb-1.5 text-[12px]" :class="gi ? 'border-t pt-4' : 'pt-2.5'">
            <Line class="w-20" />
          </div>
          <div class="divide-y divide-line">
            <div v-for="(a, i) in g.items" :key="a.id">
            <div class="grid min-h-[52px] grid-cols-[48px_20px_minmax(0,1fr)_auto] items-center gap-3 px-4 text-[13px]">
              <Line class="w-10 text-[12px]" />
              <Bone class="size-4" />
              <span class="flex min-w-0 items-center gap-2.5">
                <Bone class="size-[22px] shrink-0" />
                <Line :style="{ width: `${30 + ((a.id * 7 + i * 31) % 40)}%` }" />
              </span>
              <span class="w-3.5" />
            </div>
            <div v-if="open.includes(a.id) && a.detail" class="pb-4 pl-[99px] pr-4">
              <Bone v-if="boxH(a)" class="w-full !rounded-[var(--r-inner)]" :style="{ height: `${boxH(a)}px` }" />
              <div v-if="a.detail.meta || a.ip" class="relative mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-[12px]">
                <span v-for="[k, v] in a.detail.meta ?? []" :key="k" class="invisible">{{ k }} <span class="num">{{ v }}</span></span>
                <span v-if="a.ip" class="invisible">From <span class="num font-mono">{{ a.ip }}</span></span>
                <span class="absolute inset-x-0 top-0 flex h-[18px] items-center"><Bone class="h-2 w-3/5" /></span>
              </div>
            </div>
            </div>
          </div>
        </div>
      </template>
    <Empty v-if="live && activityState.error && !groups.length" title="Can't load activity" :body="activityState.error">
      <button class="btn btn-quiet" :disabled="activityState.loading" @click="loadActivity()"><Ico name="restart" class="text-[15px]" />Try again</button>
    </Empty>
    <Empty v-else-if="!groups.length" :title="query ? `Nothing matches “${query}”` : 'Nothing here yet'" body="Try another filter, or look further back by exporting the full log." />
    <div v-for="(g, gi) in groups" :key="g.name">
      <div class="flex items-baseline gap-2 border-b border-line px-4 pb-1.5 text-[12px] font-medium text-ink-3" :class="gi ? 'border-t pt-4' : 'pt-2.5'">
        {{ g.name }}
        <span class="num font-normal">{{ g.items.length }}</span>
      </div>
      <div class="divide-y divide-line">
        <div v-for="a in g.items" :key="a.id">
          <button class="group grid min-h-[52px] w-full grid-cols-[48px_20px_minmax(0,1fr)_auto] items-center gap-3 px-4 text-left text-[13px] transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="a.detail && toggle(a.id)">
            <span class="num font-mono text-[12px] text-ink-3">{{ time(a) }}</span>
            <Ico :name="icons[a.kind]" class="text-[15px] text-ink-3" />
            <span class="flex min-w-0 items-center gap-2.5">
              <Head v-if="a.player" :name="a.who" :size="22" />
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
              <div v-if="a.detail" class="pb-4 pl-[99px] pr-4">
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
                  <button class="icon-btn size-6" title="Copy" @click.stop="toast({ title: 'Copied' })"><Ico name="copy" class="text-[13px]" /></button>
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
    </Loaded>
    <template #foot>
      <span class="pl-2 text-[12px] text-ink-3">Kept for 90 days</span>
      <button class="btn btn-quiet ml-auto h-8" @click="toast({ title: 'Exporting the log', body: 'A CSV with everything from the last 90 days.' })"><Ico name="download" class="text-[14px]" />Export</button>
    </template>
  </Panel>
</template>

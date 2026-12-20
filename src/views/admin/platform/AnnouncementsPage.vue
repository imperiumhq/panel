<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, nextTick, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import TimePicker from '../../../components/ui/TimePicker.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Field from '../../../shell/ui/Field.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { games, gameLabel } from '../../../lib/app/games'
import { toast } from '../../../lib/toast'
import { announcements, locations, nodes, servers, users, type Announcement } from '../../../lib/admin/data'
import { take } from '../../../lib/admin/nav'

const audienceOpts = [
  { value: 'everyone', label: 'Everyone', group: 'People' },
  { value: 'staff', label: 'Staff only', group: 'People' },
  { value: 'owners', label: 'People who own a server', group: 'People' },
  ...locations.map((l) => ({ value: `location:${l.id}`, label: l.name, hint: 'Servers in this location', group: 'Location' })),
  ...nodes.map((n) => ({ value: `node:${n.id}`, label: n.name, hint: 'Servers on this node', group: 'Node' })),
  ...games.map((g) => ({ value: `game:${g.id}`, label: gameLabel(g), group: 'Game' })),
]
const audienceName = (a: string) => audienceOpts.find((o) => o.value === a)?.label ?? a
function reach(a: string) {
  const [k, v] = a.split(':')
  const owners = (list: typeof servers) => new Set(list.map((s) => s.owner)).size
  if (k === 'everyone') return users.filter((u) => u.status === 'active').length
  if (k === 'staff') return users.filter((u) => u.role).length
  if (k === 'owners') return owners(servers)
  if (k === 'location') return owners(servers.filter((s) => nodes.find((n) => n.id === s.node)?.location === v))
  if (k === 'node') return owners(servers.filter((s) => s.node === v))
  if (k === 'game') return owners(servers.filter((s) => s.game === v))
  return 0
}

const toneIcon = { info: 'info', warn: 'warning', good: 'check' } as const
const toneText = { info: 'text-accent', warn: 'text-warn', good: 'text-good' }
const statusText = { live: 'Live', scheduled: 'Scheduled', ended: 'Ended', draft: 'Draft' }
const statusDot = { live: 'bg-good', scheduled: 'bg-accent', ended: 'bg-edge', draft: 'bg-edge' }

const dayOpts = Array.from({ length: 21 }, (_, i) => {
  const d = new Date(Date.now() + i * 864e5)
  return { value: String(i), label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) }
})
const dayLabel = (i: string) => dayOpts.find((d) => d.value === i)?.label ?? ''

const blank = () => ({ id: 0, title: '', body: '', tone: 'info' as Announcement['tone'], audience: 'everyone', when: 'now' as 'now' | 'later', day: '1', at: '09:00', until: 'never' as 'never' | 'set', endDay: '2', endAt: '09:00', dismissible: true, link: '' })
const editing = ref<ReturnType<typeof blank> | null>(take('add') ? blank() : null)
const titleInput = ref<HTMLInputElement>()
function compose(a?: Announcement) {
  editing.value = a ? { ...blank(), id: a.id, title: a.title, body: a.body, tone: a.tone, audience: a.audience, dismissible: a.dismissible, link: a.link ?? '' } : blank()
  nextTick(() => titleInput.value?.focus())
}
const e = computed(() => editing.value!)
const linkOk = computed(() => !e.value.link || /^https?:\/\/\S+\.\S+$/.test(e.value.link))
const valid = computed(() => !!editing.value && e.value.title.trim().length > 0 && e.value.title.length <= 80 && e.value.body.length <= 280 && linkOk.value)

function publish(draft = false) {
  const x = editing.value
  if (!x || (!draft && !valid.value)) return
  const status: Announcement['status'] = draft ? 'draft' : x.when === 'now' ? 'live' : 'scheduled'
  const a: Announcement = {
    id: x.id || Date.now(),
    title: x.title.trim() || 'Untitled',
    body: x.body.trim(),
    tone: x.tone,
    audience: x.audience,
    starts: x.when === 'now' ? 'Now' : `${dayLabel(x.day)}, ${x.at}`,
    ends: x.until === 'never' ? 'When removed' : `${dayLabel(x.endDay)}, ${x.endAt}`,
    status,
    dismissible: x.dismissible,
    link: x.link || undefined,
    views: 0,
  }
  const i = announcements.findIndex((y) => y.id === a.id)
  const before = i >= 0 ? { ...announcements[i] } : null
  if (i >= 0) announcements.splice(i, 1, a)
  else announcements.unshift(a)
  editing.value = null
  toast({
    title: draft ? 'Saved as a draft' : status === 'live' ? 'Announcement is live' : 'Announcement scheduled',
    body: draft ? undefined : `${reach(a.audience)} people will see it${status === 'scheduled' ? ` from ${a.starts}` : ''}.`,
    action: { label: 'Undo', run: () => (before ? announcements.splice(announcements.indexOf(a), 1, before) : announcements.splice(announcements.indexOf(a), 1)) },
  })
}
function end(a: Announcement) {
  const was = a.status
  a.status = 'ended'
  toast({ title: `Ended ${a.title}`, body: 'Nobody sees it any more.', tone: 'info', action: { label: 'Undo', run: () => (a.status = was) } })
}
function remove(a: Announcement) {
  const i = announcements.indexOf(a)
  announcements.splice(i, 1)
  toast({ title: 'Deleted', tone: 'info', action: { label: 'Undo', run: () => announcements.splice(i, 0, a) } })
}
const order = { live: 0, scheduled: 1, draft: 2, ended: 3 }
const sorted = computed(() => [...announcements].sort((a, b) => order[a.status] - order[b.status]))
const dismissed = ref(false)
</script>

<template>
  <div>
    <PageHead title="Announcements" body="A short message at the top of people’s home page. Aim it at everyone, or only the people on one node, location or game.">
      <button class="btn btn-primary" :disabled="!!editing" @click="compose()"><Ico name="megaphone" class="text-[15px]" />New announcement</button>
    </PageHead>

    <Loaded id="admin-announcements">
      <template #skeleton><SkelTable cols="minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr) 90px 32px" :n="5" :rows="3" :h="62" :toolbar="false" /></template>

      <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Transition name="tab">
          <Panel v-if="editing" flush>
            <template #head><h2 class="h2">{{ e.id ? 'Edit announcement' : 'New announcement' }}</h2></template>
            <div class="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
              <div class="grid content-start gap-4 border-line px-4 py-4 lg:border-r">
                <Field label="Title" :error="e.title.length > 80 ? `${e.title.length} of 80 characters.` : ''"><input ref="titleInput" v-model="e.title" class="field h-9" placeholder="Maintenance on Sunday" /></Field>
                <Field label="Message" :hint="`${e.body.length} of 280`" :error="e.body.length > 280 ? 'Too long. Link to a page for the details.' : ''"><textarea v-model="e.body" rows="3" class="field resize-none py-2 leading-[19px]" placeholder="What’s happening, and what people should do." /></Field>
                <Field label="Link" :error="linkOk ? '' : 'Use a full address.'" hint="Optional. Shown as Read more."><input v-model="e.link" class="field h-9 font-mono text-[12.5px]" placeholder="https://status.example.com" spellcheck="false" /></Field>
                <Field label="Kind"><Seg v-model="e.tone" size="md" :options="[{ id: 'info', label: 'News' }, { id: 'warn', label: 'Heads up' }, { id: 'good', label: 'Good news' }]" /></Field>
                <Field label="Who sees it" :hint="`About ${reach(e.audience)} people`"><Select v-model="e.audience" class="h-9" searchable :options="audienceOpts" :menu-width="300" /></Field>
                <Field label="Starts">
                  <div class="flex flex-wrap items-center gap-2">
                    <Seg v-model="e.when" size="md" :options="[{ id: 'now', label: 'Now' }, { id: 'later', label: 'Later' }]" />
                    <template v-if="e.when === 'later'"><Select v-model="e.day" class="h-9 w-[150px]" :options="dayOpts" /><TimePicker v-model="e.at" /></template>
                  </div>
                </Field>
                <Field label="Ends">
                  <div class="flex flex-wrap items-center gap-2">
                    <Seg v-model="e.until" size="md" :options="[{ id: 'never', label: 'When I remove it' }, { id: 'set', label: 'At a set time' }]" />
                    <template v-if="e.until === 'set'"><Select v-model="e.endDay" class="h-9 w-[150px]" :options="dayOpts" /><TimePicker v-model="e.endAt" /></template>
                  </div>
                </Field>
                <label class="flex cursor-pointer items-center gap-3 text-[13px]"><Toggle v-model="e.dismissible" />People can close it</label>
              </div>
              <div class="grid content-start gap-3 bg-ground px-4 py-4 max-lg:border-t max-lg:border-line">
                <div class="flex items-center justify-between text-[12px] text-ink-3"><span>Preview</span><button v-if="dismissed" class="hover:text-ink" @click="dismissed = false">Show again</button></div>
                <div class="rounded-[var(--r-card)] bg-ground p-3 shadow-[inset_0_0_0_1px_var(--color-line)]">
                  <div class="mb-3 flex items-center gap-2 text-[12px] text-ink-3"><span class="h-2 w-14 rounded-full well-fill" /><span class="ml-auto h-2 w-8 rounded-full well-fill" /></div>
                  <Transition name="tab">
                    <div v-if="!dismissed" class="sheet flex items-start gap-3 px-3.5 py-3">
                      <Ico :name="toneIcon[e.tone]" class="mt-px shrink-0 text-[15px]" :class="toneText[e.tone]" />
                      <div class="min-w-0 flex-1">
                        <div class="text-[13px] font-medium" :class="!e.title && 'text-ink-3'">{{ e.title || 'Your title' }}</div>
                        <div class="mt-0.5 break-words text-[12.5px] leading-[18px] text-ink-2" :class="!e.body && 'text-ink-3'">{{ e.body || 'Your message shows here.' }}</div>
                        <a v-if="e.link" class="mt-1.5 inline-flex items-center gap-1 text-[12.5px] font-medium text-accent">Read more<Ico name="arrowright" class="text-[12px]" /></a>
                      </div>
                      <button v-if="e.dismissible" class="icon-btn -mr-1 -mt-1 size-7 text-ink-3" title="Close" @click="dismissed = true"><Ico name="close" class="text-[13px]" /></button>
                    </div>
                  </Transition>
                  <div class="mt-3 grid grid-cols-2 gap-2"><div class="sheet h-14" /><div class="sheet h-14" /></div>
                </div>
                <p class="text-[12px] leading-[17px] text-ink-3">{{ audienceName(e.audience) }} · {{ e.when === 'now' ? 'from now' : `from ${dayLabel(e.day)}, ${e.at}` }} · {{ e.until === 'never' ? 'until you remove it' : `until ${dayLabel(e.endDay)}, ${e.endAt}` }}</p>
              </div>
            </div>
            <template #foot>
              <button class="btn btn-quiet h-8" @click="editing = null">Cancel</button>
              <button class="btn btn-quiet ml-auto h-8" @click="publish(true)">Save draft</button>
              <button class="btn btn-primary h-8" :disabled="!valid" @click="publish()">{{ e.when === 'now' ? 'Publish' : 'Schedule' }}</button>
            </template>
          </Panel>
        </Transition>

        <Panel flush>
          <template #head><h2 class="h2">All announcements</h2><span class="num text-[12.5px] text-ink-3">{{ announcements.length }}</span></template>
          <Empty v-if="!announcements.length" title="Nothing announced yet" body="Use one for maintenance, outages or news." />
          <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-3" style="--cols: minmax(0, 1.6fr) minmax(0, 0.9fr) minmax(0, 1fr) 90px 32px"><span>Message</span><span>Who sees it</span><span>When</span><span>Status</span><span /></div>
          <TransitionGroup name="arow" tag="div">
            <div v-for="a in sorted" :key="a.id" class="arow items-center gap-4 border-b border-line px-4 py-3 last:border-b-0" style="--cols: minmax(0, 1.6fr) minmax(0, 0.9fr) minmax(0, 1fr) 90px 32px">
              <div class="flex min-w-0 items-start gap-3">
                <Ico :name="toneIcon[a.tone]" class="mt-0.5 shrink-0 text-[14px]" :class="a.status === 'ended' ? 'text-ink-3' : toneText[a.tone]" />
                <div class="min-w-0"><div class="truncate text-[13px] font-medium" :class="a.status === 'ended' && 'text-ink-2'">{{ a.title }}</div><div class="truncate text-[12px] text-ink-3">{{ a.body }}</div></div>
              </div>
              <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ audienceName(a.audience) }}</span>
              <span class="min-w-0 text-[12px] text-ink-3 max-md:hidden"><span class="block truncate text-ink-2">{{ a.starts }}</span><span class="block truncate">to {{ a.ends.startsWith('When') ? a.ends.toLowerCase() : a.ends }}</span></span>
              <span class="flex items-center gap-2 text-[12.5px] text-ink-2"><StateIcon :tone="statusDot[a.status]" />{{ statusText[a.status] }}</span>
              <span class="flex justify-end"><Menu :items="[{ label: 'Edit', icon: 'edit', run: () => compose(a) }, ...(a.status === 'live' || a.status === 'scheduled' ? [{ label: 'End now', icon: 'stop' as const, run: () => end(a) }] : []), { sep: true, label: '' }, { label: 'Delete', icon: 'trash', danger: true, run: () => remove(a) }]" /></span>
            </div>
          </TransitionGroup>
        </Panel>
      </div>
    </Loaded>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.18s var(--ease-out-soft),
    transform 0.26s var(--ease-out-soft);
}
.tab-enter-from,
.tab-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>

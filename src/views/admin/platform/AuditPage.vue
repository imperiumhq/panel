<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Avatar from '../../../shell/admin/ui/Avatar.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { audit, nodes, servers, settings, templates, userByName, type Audit, type AuditKind } from '../../../lib/admin/data'
import { auditIcon, auditLabel, download } from '../../../lib/admin/ui'
import Modal from '../../../components/ui/Modal.vue'
import Spin from '../../../shell/ui/Spin.vue'
import EnterpriseNote from '../../../shell/admin/ui/EnterpriseNote.vue'
import { ApiError, live, message } from '../../../lib/api/client'
import { adminApi, auditExportUrl, canAdmin } from '../../../lib/api/admin'
import { ENTERPRISE_URL } from '../../../lib/admin/enterprise'

const licensed = ref<boolean | null>(live ? null : true)
const keepDays = ref<number | null>(live ? null : settings.limits.auditDays)
const keepDraft = ref(live ? '' : String(settings.limits.auditDays))
const keepBusy = ref(false)
const keepError = ref('')
const upsell = ref(false)
onMounted(async () => {
  if (!live) return
  try {
    keepDays.value = (await adminApi.retention()).days
    keepDraft.value = keepDays.value ? String(keepDays.value) : ''
    licensed.value = true
  } catch (e) {
    licensed.value = e instanceof ApiError && e.status === 402 ? false : null
  }
})
const keepText = computed(() => (keepDays.value ? `kept for ${keepDays.value} days` : 'kept forever'))
async function saveKeep() {
  keepError.value = ''
  const v = keepDraft.value.trim()
  const days = v === '' ? null : Number(v)
  if (days !== null && (!Number.isInteger(days) || days < 7)) return (keepError.value = 'Use a whole number of days, 7 or more, or leave it empty to keep everything.')
  if (keepBusy.value) return
  keepBusy.value = true
  try {
    keepDays.value = live ? (await adminApi.setRetention(days)).days : days
    toast({ title: 'Saved', body: keepDays.value ? `Entries older than ${keepDays.value} days are deleted each minute.` : 'Entries are kept forever.' })
  } catch (e) {
    keepError.value = message(e)
  } finally {
    keepBusy.value = false
  }
}
const sinceOf = () => (range.value === 'all' ? undefined : new Date(Date.now() - maxAge.value * 60_000).toISOString())
function liveExport(type: 'csv' | 'jsonl') {
  if (!licensed.value) return (upsell.value = true)
  const a = document.createElement('a')
  a.href = auditExportUrl(type, sinceOf())
  a.click()
  toast({ title: 'Export started', body: 'Your browser saves the file when it is ready.', tone: 'info' })
}

const kind = ref<'all' | AuditKind>('all')
const who = ref('everyone')
const range = ref('all')
const q = ref('')
const risky = ref(false)
const open = ref<number[]>([audit[0]?.id ?? 0])

const kinds = Object.keys(auditLabel) as AuditKind[]
const people = computed(() => {
  const names = [...new Set(audit.map((a) => a.who))].filter((n) => n !== 'System')
  return [{ value: 'everyone', label: 'Everyone' }, ...names.map((n) => ({ value: n, label: n, group: 'Staff' })), { value: 'System', label: 'Imperium', hint: 'Crashes, heartbeats and automatic jobs', group: 'Automatic' }]
})
const maxAge = computed(() => ({ all: Infinity, day: 1440, week: 10080, month: 43200 })[range.value as 'all'])

const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  return audit.filter(
    (a) =>
      (kind.value === 'all' || a.kind === kind.value) &&
      (who.value === 'everyone' || a.who === who.value) &&
      a.at <= maxAge.value &&
      (!risky.value || a.danger) &&
      (!t || `${a.who} ${a.text} ${a.target ?? ''} ${a.ip ?? ''} ${a.meta?.flat().join(' ') ?? ''}`.toLowerCase().includes(t)),
  )
})

const now = new Date()
const when = (a: Audit) => new Date(now.getTime() - a.at * 60_000)
const time = (a: Audit) => when(a).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const groups = computed(() => {
  const out: { name: string; items: Audit[] }[] = []
  const midnight = new Date(now)
  midnight.setHours(0, 0, 0, 0)
  for (const a of shown.value) {
    const d = when(a)
    const name = d >= midnight ? 'Today' : d >= new Date(midnight.getTime() - 864e5) ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
    const g = out.find((x) => x.name === name)
    if (g) g.items.push(a)
    else out.push({ name, items: [a] })
  }
  return out
})
const toggle = (id: number) => (open.value = open.value.includes(id) ? open.value.filter((x) => x !== id) : [...open.value, id])

function targetLink(a: Audit) {
  if (!a.target) return null
  const s = servers.find((x) => x.name === a.target)
  if (s) return `admin/servers/${s.id}`
  const n = nodes.find((x) => x.name === a.target)
  if (n) return `admin/nodes/${n.id}`
  const u = userByName(a.target)
  if (u) return `admin/users/${u.id}`
  const t = templates.find((x) => x.name === a.target)
  if (t) return `admin/templates/${t.id}`
  return null
}

function exportAs(type: 'csv' | 'json') {
  const rows = shown.value.map((a) => ({ time: when(a).toISOString(), who: a.who, kind: a.kind, action: a.text, target: a.target ?? '', ip: a.ip ?? '', details: Object.fromEntries(a.meta ?? []) }))
  if (type === 'json') download(`audit-${now.toISOString().slice(0, 10)}.json`, JSON.stringify(rows, null, 2))
  else {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const csv = ['time,who,kind,action,target,ip,details', ...rows.map((r) => [r.time, r.who, r.kind, r.action, r.target, r.ip, JSON.stringify(r.details)].map((v) => esc(String(v))).join(','))].join('\n')
    download(`audit-${now.toISOString().slice(0, 10)}.csv`, csv, 'text/csv')
  }
  toast({ title: `Exported ${rows.length} entries`, body: type.toUpperCase() })
}
const filtered = computed(() => kind.value !== 'all' || who.value !== 'everyone' || range.value !== 'all' || risky.value || !!q.value)
function reset() {
  kind.value = 'all'
  who.value = 'everyone'
  range.value = 'all'
  risky.value = false
  q.value = ''
}
</script>

<template>
  <div>
    <PageHead title="Audit log" :body="`Everything staff and the panel itself have done, ${live ? keepText : `kept for ${settings.limits.auditDays} days`}. Nobody can edit entries.`">
      <Menu :items="live ? [{ label: 'Export as CSV', icon: 'download', run: () => liveExport('csv') }, { label: 'Export as JSON lines', icon: 'code', run: () => liveExport('jsonl') }] : [{ label: 'Export as CSV', icon: 'download', run: () => exportAs('csv') }, { label: 'Export as JSON', icon: 'code', run: () => exportAs('json') }]" align="right">
        <template #default="{ toggle }"><button class="btn btn-quiet" @click.stop="toggle()"><Ico name="download" class="text-[14px]" />Export</button></template>
      </Menu>
    </PageHead>

    <Loaded id="admin-audit">
      <template #skeleton>
        <div class="sheet">
          <div class="flex gap-2 border-b border-line px-3 py-2.5"><Bone class="h-8 w-56" /><Bone class="h-8 w-80" /></div>
          <div v-for="i in 9" :key="i" class="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"><Bone class="size-7 !rounded-full" /><Bone class="h-3" :class="i % 2 ? 'w-72' : 'w-96'" /><Bone class="ml-auto h-2.5 w-10" /></div>
        </div>
      </template>

      <Panel v-if="licensed !== null && canAdmin('admin')" flush class="mb-4">
        <template #head><h2 class="h2">Keep entries for</h2></template>
        <EnterpriseNote v-if="!licensed" title="Export and retention are part of Imperium Enterprise." body="Without a license every entry is kept forever and you can read them all here." />
        <div v-else class="flex flex-wrap items-start gap-3 px-4 py-3.5">
          <label class="field field-wrap h-9 w-40"><input v-model="keepDraft" inputmode="numeric" class="num" placeholder="Forever" /><span class="text-[12px] text-ink-2">days</span></label>
          <button class="btn btn-quiet h-9" :disabled="keepBusy" @click="saveKeep"><Spin v-if="keepBusy" />Save</button>
          <p class="min-w-0 basis-full text-[12.5px] leading-[18px]" :class="keepError ? 'text-bad' : 'text-ink-2'">{{ keepError || 'Older entries are deleted for good. Leave it empty to keep everything. Export first if you need a copy.' }}</p>
        </div>
      </Panel>

      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-56"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Search, or an IP" /></label>
            <Select v-model="kind" class="w-[calc(50%-4px)] sm:w-[140px]" :options="[{ value: 'all', label: 'Everything' }, ...kinds.map((k) => ({ value: k, label: auditLabel[k], icon: auditIcon[k] }))]" />
            <Select v-model="who" class="w-[calc(50%-4px)] sm:w-[140px]" :options="people" :menu-width="260" />
            <Select v-model="range" class="w-[calc(50%-4px)] sm:w-[140px]" :options="[{ value: 'all', label: 'Any time' }, { value: 'day', label: 'Last 24 hours' }, { value: 'week', label: 'Last 7 days' }, { value: 'month', label: 'Last 30 days' }]" />
            <label class="flex h-8 cursor-pointer items-center gap-2 px-1 text-[12.5px] text-ink-2"><Toggle v-model="risky" />Only risky</label>
            <button v-if="filtered" class="btn h-8 px-2 text-[12.5px] text-ink-3 hover:text-ink" @click="reset">Clear</button>
          </div>
        </template>

        <Empty v-if="!shown.length" title="Nothing matches" body="Try a wider time range or fewer filters."><button class="btn btn-quiet" @click="reset">Clear filters</button></Empty>
        <div v-for="g in groups" :key="g.name">
          <div class="sticky top-[var(--nav-h)] z-[1] border-b border-line bg-surface/95 px-4 py-2 text-[12px] font-medium text-ink-3 backdrop-blur">{{ g.name }}</div>
          <div v-for="a in g.items" :key="a.id" class="border-b border-line last:border-b-0">
            <button class="flex w-full items-center gap-3 px-4 py-2.5 text-left hov" @click="a.meta || a.ip ? toggle(a.id) : null">
              <Avatar v-if="a.who !== 'System'" :name="a.who" :size="26" :strong="userByName(a.who)?.role === 'owner'" />
              <span v-else class="grid size-[26px] shrink-0 place-items-center"><Ico name="server" class="text-[15px] text-ink-3" /></span>
              <span class="min-w-0 flex-1 text-[13px] leading-[19px]">
                <span class="font-medium">{{ a.who === 'System' ? 'Imperium' : a.who }}</span>
                <span class="text-ink-2">{{ ' ' + a.text }}</span>
                <template v-if="a.target">{{ ' ' }}<span class="font-medium" :class="targetLink(a) && 'cursor-pointer hover:underline'" @click.stop="targetLink(a) && go(targetLink(a)!)">{{ a.target }}</span></template>
              </span>
              <Ico v-if="a.danger" name="warning" class="shrink-0 text-[13px] text-warn" title="Worth a look" />
              <span class="hidden shrink-0 items-center gap-1.5 text-[12px] text-ink-3 sm:flex"><Ico :name="auditIcon[a.kind]" class="text-[12px]" />{{ auditLabel[a.kind] }}</span>
              <span class="num w-11 shrink-0 text-right text-[12px] text-ink-3">{{ time(a) }}</span>
              <Ico v-if="a.meta || a.ip" name="down" class="shrink-0 text-[13px] text-ink-3 transition-transform duration-200" :class="open.includes(a.id) && 'rotate-180'" />
              <span v-else class="w-[13px] shrink-0" />
            </button>
            <div class="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]" :class="open.includes(a.id) ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
              <div class="min-h-0 overflow-hidden">
                <dl class="mb-3 ml-[54px] mr-4 grid gap-x-6 gap-y-1.5 rounded-[var(--r-inner)] px-3.5 py-2.5 text-[12.5px] shadow-[inset_0_0_0_1px_var(--color-line)] sm:grid-cols-[130px_minmax(0,1fr)]">
                  <template v-for="m in a.meta ?? []" :key="m[0]"><dt class="text-ink-3">{{ m[0] }}</dt><dd class="text-ink-2">{{ m[1] }}</dd></template>
                  <template v-if="a.ip"><dt class="text-ink-3">IP address</dt><dd class="flex items-center gap-2 font-mono text-[12px] text-ink-2">{{ a.ip }}<button class="font-sans text-[12px] text-ink-3 hover:text-ink" @click="q = a.ip!">Show all from here</button></dd></template>
                  <dt class="text-ink-3">Exact time</dt><dd class="text-ink-2">{{ when(a).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'medium' }) }}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
        <template #foot><span class="num pl-2 text-[12px] text-ink-3">{{ shown.length }} of {{ audit.length }} entries · {{ shown.filter((a) => a.danger).length }} risky</span></template>
      </Panel>
    </Loaded>

    <Modal v-if="upsell" title="Export needs Enterprise" body="Downloading the whole audit log as CSV or JSON lines, and deleting old entries on a schedule, come with an Imperium Enterprise license. You can still read every entry here." :width="440" @close="upsell = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="upsell = false">Close</button>
        <a :href="ENTERPRISE_URL" target="_blank" rel="noopener" class="btn btn-primary ml-auto h-8">About Enterprise</a>
      </template>
    </Modal>
  </div>
</template>

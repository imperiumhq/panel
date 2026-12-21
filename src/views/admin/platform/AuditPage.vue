<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Avatar from '../../../shell/admin/ui/Avatar.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { auditAreas, type Audit, type AuditKind } from '../../../lib/admin/audit'
import { userByName } from '../../../lib/admin/data'
import { auditIcon, auditLabel } from '../../../lib/admin/ui'
import Modal from '../../../components/ui/Modal.vue'
import Spin from '../../../shell/ui/Spin.vue'
import EnterpriseNote from '../../../shell/admin/ui/EnterpriseNote.vue'
import { ApiError, message } from '../../../lib/api/client'
import { adminApi, auditExportUrl, canAdmin } from '../../../lib/api/admin'
import { useAudit } from '../../../lib/api/admin-audit'
import { ENTERPRISE_URL } from '../../../lib/admin/enterprise'

const licensed = ref<boolean | null>(null)
const keepDays = ref<number | null>(null)
const keepDraft = ref('')
const keepBusy = ref(false)
const keepError = ref('')
const upsell = ref(false)
onMounted(async () => {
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
    keepDays.value = (await adminApi.setRetention(days)).days
    toast({ title: 'Saved', body: keepDays.value ? `Entries older than ${keepDays.value} days are deleted each minute.` : 'Entries are kept forever.' })
  } catch (e) {
    keepError.value = message(e)
  } finally {
    keepBusy.value = false
  }
}
function exportAs(type: 'csv' | 'jsonl') {
  if (!licensed.value) return (upsell.value = true)
  const a = document.createElement('a')
  a.href = auditExportUrl(type, dates.value.since, dates.value.until)
  a.click()
  toast({ title: 'Export started', body: range.value === 'all' ? 'The whole log. Your browser saves the file when it is ready.' : 'The dates you picked, for everyone and every action.', tone: 'info' })
}

const day = 864e5
const kind = ref<'all' | AuditKind>('all')
const who = ref('everyone')
const range = ref<'all' | 'day' | 'week' | 'month' | 'pick'>('all')
const from = ref('')
const to = ref('')
const q = ref('')
const risky = ref(false)
const open = ref<string[]>([])

const kinds = Object.keys(auditLabel) as AuditKind[]
const typed = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s.trim()) && !Number.isNaN(Date.parse(s.trim())) ? new Date(`${s.trim()}T00:00:00`) : null)
const badDate = (s: string) => !!s.trim() && !typed(s)
const start = Date.now()
const dates = computed<{ since?: string; until?: string }>(() => {
  if (range.value === 'pick') {
    const [a, b] = [typed(from.value), typed(to.value)]
    return { since: a?.toISOString(), until: b ? new Date(b.getTime() + day).toISOString() : undefined }
  }
  const back = { all: 0, day, week: 7 * day, month: 30 * day }[range.value]
  return back ? { since: new Date(start - back).toISOString() } : {}
})

const { items, people, next, loading, loaded, error, more, again } = useAudit(
  () => ({
    limit: 100,
    ...dates.value,
    q: q.value.trim() || undefined,
    action: kind.value === 'all' ? undefined : auditAreas[kind.value].join(','),
    actor: who.value === 'everyone' ? undefined : who.value,
    risky: risky.value ? 1 : undefined,
  }),
  300,
)

const whoOpts = computed(() => [{ value: 'everyone', label: 'Everyone' }, ...people.value.map((p) => ({ value: p.id, label: p.name, group: 'Staff' })), { value: 'system', label: 'Imperium', hint: 'Things the panel did by itself', group: 'Automatic' }])
const roleOfName = (name: string) => userByName(name)?.role

const time = (a: Audit) => a.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const groups = computed(() => {
  const out: { name: string; items: Audit[] }[] = []
  const midnight = new Date()
  midnight.setHours(0, 0, 0, 0)
  const year = midnight.getFullYear()
  for (const a of items.value) {
    const name = a.at >= midnight ? 'Today' : a.at.getTime() >= midnight.getTime() - day ? 'Yesterday' : a.at.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(a.at.getFullYear() === year ? {} : { year: 'numeric' }) })
    const g = out.at(-1)
    if (g?.name === name) g.items.push(a)
    else out.push({ name, items: [a] })
  }
  return out
})
const endText = computed(() => (next.value ? 'There are older entries.' : 'That is everything.'))
const toggle = (id: string) => (open.value = open.value.includes(id) ? open.value.filter((x) => x !== id) : [...open.value, id])
const canOpen = (a: Audit) => !!a.link && canAdmin(`admin.${a.link.split('/')[0]}.read` as 'admin.servers.read')

const filtered = computed(() => kind.value !== 'all' || who.value !== 'everyone' || range.value !== 'all' || risky.value || !!q.value)
function reset() {
  kind.value = 'all'
  who.value = 'everyone'
  range.value = 'all'
  from.value = ''
  to.value = ''
  risky.value = false
  q.value = ''
}
</script>

<template>
  <div>
    <PageHead title="Audit log" :body="`Everything staff and the panel itself have done, ${keepText}. Nobody can edit entries.`">
      <Menu :items="[{ label: 'Export as CSV', icon: 'download', run: () => exportAs('csv') }, { label: 'Export as JSON lines', icon: 'code', run: () => exportAs('jsonl') }]" align="right">
        <template #default="{ toggle }"><button class="btn btn-quiet" @click.stop="toggle()"><Ico name="download" class="text-[14px]" />Export</button></template>
      </Menu>
    </PageHead>

    <Loaded :until="loaded">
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
            <label class="field field-wrap w-full sm:w-56"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Name, target or IP" /></label>
            <Select v-model="kind" class="w-[calc(50%-4px)] sm:w-[140px]" :options="[{ value: 'all', label: 'Everything' }, ...kinds.map((k) => ({ value: k, label: auditLabel[k], icon: auditIcon[k] }))]" />
            <Select v-model="who" class="w-[calc(50%-4px)] sm:w-[140px]" :options="whoOpts" :menu-width="260" />
            <Select v-model="range" class="w-[calc(50%-4px)] sm:w-[140px]" :options="[{ value: 'all', label: 'Any time' }, { value: 'day', label: 'Last 24 hours' }, { value: 'week', label: 'Last 7 days' }, { value: 'month', label: 'Last 30 days' }, { value: 'pick', label: 'Pick dates' }]" />
            <template v-if="range === 'pick'">
              <input v-model="from" class="field num h-8 w-[calc(50%-4px)] sm:w-[124px]" :class="badDate(from) && 'text-bad'" placeholder="2026-12-01" aria-label="From, as year-month-day" />
              <input v-model="to" class="field num h-8 w-[calc(50%-4px)] sm:w-[124px]" :class="badDate(to) && 'text-bad'" placeholder="2026-12-31" aria-label="To, as year-month-day" />
            </template>
            <label class="flex h-8 cursor-pointer items-center gap-2 px-1 text-[12.5px] text-ink-2"><Toggle v-model="risky" />Only risky</label>
            <button v-if="filtered" class="btn h-8 px-2 text-[12.5px] text-ink-3 hover:text-ink" @click="reset">Clear</button>
          </div>
        </template>

        <Empty v-if="error && !items.length" title="The audit log did not load" :body="error"><button class="btn btn-quiet" @click="again">Try again</button></Empty>
        <Empty v-else-if="!items.length && filtered" title="Nothing matches" body="Try a wider time range or fewer filters."><button class="btn btn-quiet" @click="reset">Clear filters</button></Empty>
        <Empty v-else-if="!items.length" title="Nothing logged yet" body="Changes staff make show up here." />
        <div v-for="g in groups" :key="g.name">
          <div class="sticky top-[var(--nav-h)] z-[1] border-b border-line bg-surface/95 px-4 py-2 text-[12px] font-medium text-ink-3 backdrop-blur">{{ g.name }}</div>
          <div v-for="a in g.items" :key="a.id" class="border-b border-line last:border-b-0">
            <button class="flex w-full items-center gap-3 px-4 py-2.5 text-left hov" :aria-expanded="open.includes(a.id)" @click="toggle(a.id)">
              <Avatar v-if="!a.system" :name="a.who" :size="26" :strong="roleOfName(a.who) === 'admin'" />
              <span v-else class="grid size-[26px] shrink-0 place-items-center"><Ico name="server" class="text-[15px] text-ink-3" /></span>
              <span class="min-w-0 flex-1 text-[13px] leading-[19px]">
                <span class="font-medium">{{ a.who }}</span>
                <span class="text-ink-2">{{ ' ' + a.text }}</span>
                <template v-if="a.target">{{ ' ' }}<span class="font-medium" :class="canOpen(a) && 'cursor-pointer hover:underline'" @click="canOpen(a) && ($event.stopPropagation(), go(`admin/${a.link}`))">{{ a.target }}</span></template>
              </span>
              <Ico v-if="a.danger" name="warning" class="shrink-0 text-[13px] text-warn" title="Worth a look" />
              <span class="hidden shrink-0 items-center gap-1.5 text-[12px] text-ink-3 sm:flex"><Ico :name="auditIcon[a.kind]" class="text-[12px]" />{{ auditLabel[a.kind] }}</span>
              <span class="num w-11 shrink-0 text-right text-[12px] text-ink-3">{{ time(a) }}</span>
              <Ico name="down" class="shrink-0 text-[13px] text-ink-3 transition-transform duration-200" :class="open.includes(a.id) && 'rotate-180'" />
            </button>
            <div class="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]" :class="open.includes(a.id) ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
              <div class="min-h-0 overflow-hidden">
                <dl class="mb-3 ml-[54px] mr-4 grid gap-x-6 gap-y-1.5 rounded-[var(--r-inner)] px-3.5 py-2.5 text-[12.5px] shadow-[inset_0_0_0_1px_var(--color-line)] sm:grid-cols-[130px_minmax(0,1fr)]">
                  <template v-for="(x, i) in a.changes" :key="i"><dt class="text-ink-3">{{ x.name }}</dt><dd class="min-w-0 text-ink-2 [overflow-wrap:anywhere]"><template v-if="x.from !== null">{{ x.from }} <span class="text-ink-3">to</span> </template>{{ x.to }}</dd></template>
                  <template v-if="a.ip"><dt class="text-ink-3">IP address</dt><dd class="flex items-center gap-2 font-mono text-[12px] text-ink-2">{{ a.ip }}<button class="font-sans text-[12px] text-ink-3 hover:text-ink" @click="q = a.ip!">Show all from here</button></dd></template>
                  <dt class="text-ink-3">Exact time</dt><dd class="text-ink-2">{{ a.at.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'medium' }) }}</dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
        <template #foot>
          <span class="num pl-2 text-[12px]" :class="error ? 'text-bad' : 'text-ink-3'">{{ error || `${items.length} ${items.length === 1 ? 'entry' : 'entries'} shown. ${endText}` }}</span>
          <button v-if="next" class="btn btn-quiet ml-auto h-7 text-[12.5px]" :disabled="loading" @click="more"><Spin v-if="loading" />Show older</button>
        </template>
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

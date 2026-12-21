<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import Ico, { type IconRole } from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Rows from '../../../components/skel/Rows.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import { toAct } from '../../../lib/api/activity'
import { canAdmin } from '../../../lib/api/admin'
import { useAudit } from '../../../lib/api/admin-audit'
import { serversApi, type ServerDetail } from '../../../lib/api/admin-servers'
import { message } from '../../../lib/api/client'
import type { Act, ActKind } from '../../../lib/server'

const props = defineProps<{ server: ServerDetail }>()
const view = ref<'server' | 'staff'>('server')
const audited = canAdmin('admin.audit')

const items = shallowRef<Act[]>([])
const next = ref<string | null>(null)
const ready = ref(false)
const loading = ref(false)
const error = ref('')
async function load(more = false) {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const r = await serversApi.activity(props.server.id, more ? (next.value ?? undefined) : undefined)
    items.value = more ? [...items.value, ...r.items.map(toAct)] : r.items.map(toAct)
    next.value = r.next
    ready.value = true
  } catch (e) {
    error.value = message(e)
  } finally {
    loading.value = false
  }
}
onMounted(() => load())

const staff = useAudit(() => (audited && view.value === 'staff' ? { target: props.server.id, limit: 50 } : null))

type Line = { id: string; who: string; text: string; more: string; at: string; icon: IconRole; ip: string }
const icons: Record<ActKind, IconRole> = { power: 'restart', files: 'file', console: 'console', backups: 'backups', users: 'users', settings: 'settings', players: 'players' }
const when = (t: number | Date) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
const lines = computed<Line[]>(() =>
  view.value === 'server'
    ? items.value.map((a) => ({ id: String(a.id), who: a.who === 'System' ? 'Imperium' : a.who, text: a.text, more: [a.detail?.command, ...(a.detail?.meta ?? []).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(', '), at: when(a.t), icon: icons[a.kind], ip: a.ip ?? '' }))
    : staff.items.value.map((a) => ({ id: a.id, who: a.who, text: a.text, more: a.changes.map((c) => `${c.name}: ${c.from === null ? '' : `${c.from} to `}${c.to ?? 'empty'}`).join(', '), at: when(a.at), icon: 'settings', ip: a.ip ?? '' })),
)
const waiting = computed(() => (view.value === 'server' ? !ready.value && !error.value : !staff.loaded.value))
const problem = computed(() => (view.value === 'server' ? error.value : staff.error.value))
const hasMore = computed(() => (view.value === 'server' ? next.value : staff.next.value))
const busy = computed(() => (view.value === 'server' ? loading.value : staff.loading.value))
const again = () => (view.value === 'server' ? load() : staff.again())
const older = () => (view.value === 'server' ? load(true) : staff.more())
</script>

<template>
  <Panel flush>
    <template #head>
      <Seg v-if="audited" v-model="view" :options="[{ id: 'server', label: 'On the server' }, { id: 'staff', label: 'Changes by staff' }]" />
      <h2 v-else class="h2">Activity</h2>
    </template>
    <Loaded :until="!waiting">
      <template #skeleton><Rows :n="8" /></template>
      <Empty v-if="problem && !lines.length" title="Can't load the activity" :body="problem"><button class="btn btn-quiet" @click="again"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
      <Empty v-else-if="!lines.length" title="Nothing yet" :body="view === 'server' ? 'What people do on this server shows up here.' : 'What staff change on this server shows up here.'" />
      <div v-else>
        <div v-for="l in lines" :key="l.id" class="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
          <Ico :name="l.icon" class="mt-0.5 text-[15px] text-ink-3" />
          <div class="min-w-0 flex-1 text-[13px]">
            <div class="break-words"><span class="font-medium">{{ l.who }}</span> {{ l.text }}</div>
            <div v-if="l.more" class="mt-0.5 line-clamp-2 break-words text-[12.5px] leading-[18px] text-ink-2">{{ l.more }}</div>
          </div>
          <div class="num shrink-0 text-right text-[12px] leading-[18px] text-ink-2"><div>{{ l.at }}</div><div v-if="l.ip" class="max-sm:hidden">{{ l.ip }}</div></div>
        </div>
        <div v-if="hasMore || problem" class="flex flex-wrap items-center justify-center gap-3 border-t border-line px-4 py-3">
          <span v-if="problem" class="text-[12.5px] text-bad">{{ problem }}</span>
          <button class="btn btn-quiet h-8" :disabled="busy" @click="older">{{ busy ? 'Loading' : 'Load older' }}</button>
        </div>
      </div>
    </Loaded>
  </Panel>
</template>

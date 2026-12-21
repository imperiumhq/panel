<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import More from '../../../shell/admin/ui/More.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { canAdmin } from '../../../lib/api/admin'
import { since } from '../../../lib/api/admin-people'
import { platformApi } from '../../../lib/api/admin-platform'
import { attempt } from '../../../lib/api/attempt'
import type { AdminBackup, AdminBackupTotals } from '../../../lib/api/contract'
import { demo } from '../../../lib/api/demo'
import { usePaged } from '../../../lib/api/paged'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

const state = ref<'all' | 'failed' | 'stuck' | 'running'>('all')
const q = ref('')
const { items, extra, next, loading, loaded, error, more, again } = usePaged<AdminBackup, { totals?: AdminBackupTotals }>((cursor) => platformApi.backups({ state: state.value === 'all' ? undefined : state.value, q: q.value.trim() || undefined, cursor }), () => [state.value, q.value.trim()])
const totals = computed(() => extra.value?.totals)

function size(b: number | null) {
  if (b === null) return ''
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let n = b
  let i = 0
  while (n >= 1024 && i < units.length - 1) ((n /= 1024), i++)
  return `${n >= 100 || i === 0 ? Math.round(n) : Math.round(n * 10) / 10} ${units[i]}`
}
const cols = 'minmax(0,1.4fr) minmax(0,1.2fr) minmax(0,1.1fr) 90px 110px 32px'

const where = (b: AdminBackup) => (b.state === 'running' ? 'Being made' : b.state === 'failed' ? 'Failed' : b.stored === 'storage' ? `In ${b.storage ?? 'the storage'}` : b.stored === 'sending' ? `Going to ${b.storage ?? 'the storage'}` : b.stored === 'stuck' ? 'Only on its node, sending fails' : 'On its node')
const wrong = (b: AdminBackup) => b.state === 'failed' || b.stored === 'stuck'

async function retry(b: AdminBackup) {
  if (!(await attempt('Could not send it again', () => platformApi.retryBackup(b.id)))) return
  toast({ title: 'Sending it again', body: b.name })
  again()
}
const dropping = ref<AdminBackup | null>(null)
const busy = ref(false)
async function drop() {
  const b = dropping.value
  if (!b || busy.value) return
  busy.value = true
  const ok = await attempt('Could not delete the backup', () => platformApi.dropBackup(b.id).then(() => true))
  busy.value = false
  if (!ok) return
  dropping.value = null
  toast({ title: 'Backup deleted', body: b.name })
  again()
}
const menu = (b: AdminBackup): MenuItem[] => [
  { label: 'Open the server', icon: 'arrowright', run: () => go(`admin/servers/${b.server.id}`) },
  ...(b.stored === 'stuck' && !demo.on && canAdmin('admin.servers.edit') ? [{ label: 'Send it again', icon: 'restart' as const, run: () => retry(b) }] : []),
  ...(b.state !== 'running' && !b.locked && !demo.on && canAdmin('admin.servers.delete') ? [{ sep: true, label: '' }, { label: 'Delete', icon: 'trash' as const, danger: true, run: () => (dropping.value = b) }] : []),
]
</script>

<template>
  <div>
    <PageHead title="Backups" body="Every backup on the panel, where it is and what went wrong.">
      <button v-if="canAdmin('admin.resources.read')" class="btn btn-quiet" @click="go('admin/storage')"><Ico name="cloud" class="text-[14px]" />Backup storage</button>
    </PageHead>
    <Loaded :until="loaded">
      <template #skeleton><SkelTable :cols="cols" :n="6" :rows="8" :h="58" :lead="false" /></template>
      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-60"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Backup, server or owner" /></label>
            <div class="scroll-thin max-w-full overflow-x-auto"><Seg v-model="state" :options="[{ id: 'all', label: 'All', count: totals?.count }, { id: 'failed', label: 'Failed', count: totals?.failed }, { id: 'stuck', label: 'Not sent', count: totals?.stuck }, { id: 'running', label: 'Being made' }]" /></div>
            <span v-if="totals" class="num ml-auto text-[12.5px] text-ink-2">{{ size(totals.bytes) }} in all</span>
          </div>
        </template>
        <div v-if="items.length" class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Backup</span><span>Server</span><span>Where</span><span>Size</span><span>Made</span><span /></div>
        <Empty v-if="!items.length && !error" :title="q || state !== 'all' ? 'No backup matches' : 'No backups yet'" :body="q || state !== 'all' ? 'Try another filter.' : 'They show up here once someone makes one.'" />
        <div v-for="b in items" :key="b.id" class="arow items-center gap-4 border-b border-line px-4 py-3 text-[12.5px] last:border-b-0" :style="{ '--cols': cols }">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 text-[13px] font-medium"><span class="truncate">{{ b.name }}</span><Ico v-if="b.locked" name="lock" class="shrink-0 text-[12px] text-ink-3" title="Locked" /></div>
            <div v-if="b.error" class="line-clamp-2 leading-[17px] text-ink-2">{{ b.error }}</div>
            <div class="truncate text-ink-2 md:hidden">{{ [b.server.name, where(b), size(b.bytes), since(b.createdAt)].filter(Boolean).join(' · ') }}</div>
          </div>
          <button class="min-w-0 text-left max-md:hidden" @click="go(`admin/servers/${b.server.id}`)"><span class="block truncate hover:text-accent">{{ b.server.name }}</span><span class="block truncate text-ink-2">{{ b.owner }}</span></button>
          <span class="flex min-w-0 items-center gap-1.5 max-md:hidden" :class="wrong(b) ? 'text-ink' : 'text-ink-2'"><Ico v-if="wrong(b)" name="warning" class="shrink-0 text-[13px] text-bad" /><span class="truncate">{{ where(b) }}</span></span>
          <span class="num text-ink-2 max-md:hidden">{{ size(b.bytes) }}</span>
          <span class="text-ink-2 max-md:hidden">{{ since(b.createdAt) }}</span>
          <span class="flex justify-end"><Menu :items="menu(b)" /></span>
        </div>
        <template #foot><More :shown="items.length" what="backups" :next="next" :loading="loading" :error="error" @more="more" @again="again" /></template>
      </Panel>
    </Loaded>

    <Dialog v-if="dropping" title="Delete this backup?" :body="`${dropping.name} of ${dropping.server.name} is removed from ${dropping.stored === 'storage' ? 'the storage and its node' : 'its node'}. This can not be undone.`" @close="dropping = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="dropping = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="drop"><Spin v-if="busy" />Delete backup</button>
      </template>
    </Dialog>
  </div>
</template>

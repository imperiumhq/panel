<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Usage from '../../../shell/admin/ui/Usage.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { locationOf, locations, nodes, portCount, portsUsed, type AdminNode } from '../../../lib/admin/data'
import { beat, nodeDot, nodeText } from '../../../lib/admin/ui'
import { size } from '../../../lib/admin/server-form'
import { adminState, canAdmin, loadNodes, updateNode } from '../../../lib/api/admin'
import { message } from '../../../lib/api/client'

const view = ref<'all' | 'attention'>('all')
const where = ref('all')
const q = ref('')

const memory = (n: AdminNode) => (n.host?.memory?.totalMiB ? { pct: Math.round((n.host.memory.usedMiB / n.host.memory.totalMiB) * 100), text: `${size(n.host.memory.usedMiB)} of ${size(n.host.memory.totalMiB)}` } : null)
const disk = (n: AdminNode) => (n.host?.disk?.totalMiB ? { pct: Math.round((n.host.disk.usedMiB / n.host.disk.totalMiB) * 100), text: `${size(n.host.disk.usedMiB)} of ${size(n.host.disk.totalMiB)}` } : null)
const why = (n: AdminNode) => (n.certificateChanged ? 'Certificate changed' : n.status !== 'online' ? nodeText[n.status] : n.runtimeDown ? 'Docker is not running' : (disk(n)?.pct ?? 0) >= 90 ? 'Disk almost full' : (memory(n)?.pct ?? 0) >= 95 ? 'Memory almost full' : n.waiting ? `${n.waiting} ${n.waiting === 1 ? 'change' : 'changes'} waiting` : '')
const attention = computed(() => nodes.filter(why))
const again = ref(false)
async function retry() {
  again.value = true
  try {
    await loadNodes()
    adminState.error = ''
  } catch (e) {
    toast({ title: 'Nodes did not load', body: message(e), tone: 'bad' })
  } finally {
    again.value = false
  }
}
const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  return (view.value === 'all' ? nodes : attention.value).filter((n) => (where.value === 'all' || n.location === where.value) && (!t || `${n.name} ${n.fqdn} ${n.ip}`.toLowerCase().includes(t)))
})

const cols = 'minmax(0,1.5fr) minmax(0,0.9fr) repeat(2,minmax(0,0.8fr)) 84px 64px 32px'

function items(n: AdminNode): MenuItem[] {
  return [
    { label: 'Open', icon: 'arrowright', run: () => go(`admin/nodes/${n.id}`) },
    { label: 'Ports', icon: 'network', run: () => go(`admin/nodes/${n.id}/ports`) },
    { label: 'Copy address', icon: 'copy', run: () => (navigator.clipboard?.writeText(n.fqdn).catch(() => {}), toast({ title: 'Address copied', body: n.fqdn })) },
    { sep: true, label: '' },
    ...(canAdmin('admin.nodes.edit') ? [{ label: n.status === 'maintenance' ? 'End maintenance' : 'Maintenance', icon: n.status === 'maintenance' ? 'play' : 'pause', run: () => updateNode(n, { maintenance: n.status !== 'maintenance' }).then((ok) => ok && toast({ title: n.status === 'maintenance' ? `${n.name} is in maintenance` : `${n.name} takes new servers again` })) } as MenuItem] : []),
  ]
}
</script>

<template>
  <div>
    <PageHead title="Nodes" body="The machines your servers run on. The panel asks each one every minute how it is doing.">
      <button v-if="canAdmin('admin.nodes.edit')" class="btn btn-primary" @click="go('admin/nodes/new')"><Ico name="plus" class="text-[15px]" />Add node</button>
    </PageHead>

    <Loaded>
      <template #skeleton><SkelTable :cols="cols" :n="7" :rows="6" :h="62" /></template>

      <Panel flush>
        <template #head>
          <Seg v-model="view" :options="[{ id: 'all', label: 'All', count: nodes.length }, { id: 'attention', label: 'Needs attention', count: attention.length }]" />
        </template>
        <template #actions>
          <Select v-model="where" class="w-[150px] max-sm:hidden" :options="[{ value: 'all', label: 'Every location' }, ...locations.map((l) => ({ value: l.id, label: l.name, hint: l.country }))]" />
          <label class="field field-wrap w-full sm:w-52">
            <Ico name="search" class="text-[14px] text-ink-3" />
            <input v-model="q" placeholder="Name, address or IP" />
          </label>
        </template>

        <div class="hidden items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-2 lg:grid" :style="{ gridTemplateColumns: cols }">
          <span>Node</span><span>Location</span><span>Memory in use</span><span>Disk in use</span><span>Servers</span><span>Daemon</span><span />
        </div>
        <Empty v-if="!nodes.length && adminState.error" title="Can't load the nodes" :body="adminState.error"><button class="btn btn-quiet" :disabled="again" @click="retry"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
        <Empty v-else-if="!shown.length" :title="q ? `No node matches ${q}` : !nodes.length ? 'No nodes yet' : 'Every node is fine'" :body="q ? 'Try the name, the address or the IP.' : !nodes.length ? 'Add a node to start running servers.' : 'Nodes that are offline, full or in maintenance show up here.'" />
        <div
          v-for="n in shown"
          :key="n.id"
          class="node-row grid cursor-pointer items-center gap-x-5 gap-y-3 border-b border-line px-4 py-3 last:border-b-0 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]"
          :style="{ '--cols': cols }"
          @click="go(`admin/nodes/${n.id}`)"
        >
          <div class="flex min-w-0 items-center gap-3">
            <StateIcon :tone="nodeDot[n.status]" />
            <div class="min-w-0">
              <div class="flex items-center gap-2 text-[13px] font-medium"><span class="truncate">{{ n.name }}</span><span v-if="why(n)" class="shrink-0 text-[12px] font-normal" :class="n.status === 'offline' || n.runtimeDown ? 'text-bad' : 'text-ink-2'">{{ why(n) }}</span></div>
              <div class="truncate font-mono text-[11.5px] text-ink-2">{{ n.fqdn }}</div>
            </div>
          </div>
          <div class="min-w-0 text-[12.5px] max-lg:hidden">
            <div class="truncate text-ink-2">{{ locationOf(n.location)?.name }}</div>
            <div class="num text-[11.5px] text-ink-2">{{ n.status === 'unlinked' ? 'Never connected' : n.status === 'offline' ? `Last seen ${beat(n.heartbeat)}` : `Seen ${beat(n.heartbeat)}` }}</div>
          </div>
          <Usage class="max-lg:hidden" :value="memory(n)?.pct ?? 0" :text="memory(n)?.text ?? 'Not known'" />
          <Usage class="max-lg:hidden" :value="disk(n)?.pct ?? 0" :text="disk(n)?.text ?? 'Not known'" />
          <div class="num text-[12.5px] max-lg:hidden">
            <div class="text-ink-2">{{ n.serverCount ?? 0 }}</div>
            <div class="text-[11.5px] text-ink-2">{{ portsUsed(n) }}/{{ portCount(n) }} ports</div>
          </div>
          <div class="text-[12.5px] max-lg:hidden">
            <div class="num font-mono text-[12px] text-ink-2">{{ n.daemon || 'None' }}</div>
          </div>
          <div class="flex items-center justify-end gap-3" @click.stop>
            <span class="num text-[12px] text-ink-2 lg:hidden">{{ n.serverCount ?? 0 }} servers</span>
            <Menu :items="items(n)" />
          </div>
          <div class="col-span-2 grid grid-cols-2 gap-4 lg:hidden">
            <Usage label="Memory" :value="memory(n)?.pct ?? 0" :text="memory(n) ? `${memory(n)!.pct}%` : 'Not known'" />
            <Usage label="Disk" :value="disk(n)?.pct ?? 0" :text="disk(n) ? `${disk(n)!.pct}%` : 'Not known'" />
          </div>
        </div>
        <template #foot>
          <span class="num pl-2 text-[12px] text-ink-2">{{ nodes.length }} {{ nodes.length === 1 ? 'node' : 'nodes' }}, {{ size(nodes.reduce((a, n) => a + n.mem * 1024, 0)) }} of {{ size(nodes.reduce((a, n) => a + n.memory * 1024, 0)) }} memory handed out to servers</span>
        </template>
      </Panel>
    </Loaded>
  </div>
</template>

<style scoped>
.node-row {
  grid-template-columns: minmax(0, 1fr) auto;
}
@media (min-width: 1024px) {
  .node-row {
    grid-template-columns: var(--cols);
  }
}
</style>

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
import { cpuNow, diskPct, latestDaemon, locationOf, locations, memPct, nodes, portCount, portsUsed, serversOn, type AdminNode } from '../../../lib/admin/data'
import { beat, health, nodeDot, nodeText } from '../../../lib/admin/ui'
import { live } from '../../../lib/api/client'
import { updateNode } from '../../../lib/api/admin'

const view = ref<'all' | 'attention'>('all')
const where = ref('all')
const q = ref('')

const attention = computed(() => nodes.filter((n) => health(n) !== 'good' || (!live && n.daemon !== latestDaemon)))
const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  return (view.value === 'all' ? nodes : attention.value).filter((n) => (where.value === 'all' || n.location === where.value) && (!t || `${n.name} ${n.fqdn} ${n.ip}`.toLowerCase().includes(t)))
})

const cols = 'minmax(0,1.5fr) minmax(0,0.9fr) repeat(3,minmax(0,0.8fr)) 84px 64px 32px'

function items(n: AdminNode): MenuItem[] {
  return [
    { label: 'Open', icon: 'arrowright', run: () => go(`admin/nodes/${n.id}`) },
    { label: 'Ports', icon: 'network', run: () => go(`admin/nodes/${n.id}/ports`) },
    { label: 'Copy address', icon: 'copy', run: () => (navigator.clipboard?.writeText(n.fqdn).catch(() => {}), toast({ title: 'Address copied', body: n.fqdn })) },
    { sep: true, label: '' },
    live
      ? { label: n.status === 'maintenance' ? 'End maintenance' : 'Maintenance', icon: n.status === 'maintenance' ? 'play' : 'pause', run: () => updateNode(n, { maintenance: n.status !== 'maintenance' }).then((ok) => ok && toast({ title: n.status === 'maintenance' ? `${n.name} is in maintenance` : `${n.name} takes new servers again` })) }
      : n.status === 'draining'
      ? { label: 'Stop draining', icon: 'play', run: () => ((n.status = 'online'), (n.public = true), toast({ title: `${n.name} takes new servers again` })) }
      : { label: 'Drain', icon: 'pause', run: () => go(`admin/nodes/${n.id}/maintenance`) },
    ...(!live && n.daemon !== latestDaemon ? [{ label: `Update daemon to ${latestDaemon}`, icon: 'update' as const, run: () => go(`admin/nodes/${n.id}/maintenance`) }] : []),
  ]
}
</script>

<template>
  <div>
    <PageHead title="Nodes" body="The machines your servers run on. Each one runs the Imperium daemon and reports in every few seconds.">
      <button class="btn btn-primary" @click="go('admin/nodes/new')"><Ico name="plus" class="text-[15px]" />Add node</button>
    </PageHead>

    <Loaded id="admin-nodes">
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

        <div class="hidden items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3 lg:grid" :style="{ gridTemplateColumns: cols }">
          <span>Node</span><span>Location</span><span>CPU</span><span>Memory</span><span>Disk</span><span>Servers</span><span>Daemon</span><span />
        </div>
        <Empty v-if="!shown.length" :title="q ? `No node matches “${q}”` : 'Every node is healthy'" :body="q ? 'Try the name, the address or the IP.' : 'Nodes that are offline, busy or behind on updates show up here.'" />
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
              <div class="flex items-center gap-2 text-[13px] font-medium"><span class="truncate">{{ n.name }}</span><span v-if="n.status !== 'online'" class="shrink-0 text-[12px] font-normal" :class="n.status === 'offline' ? 'text-bad' : 'text-warn'">{{ nodeText[n.status] }}</span></div>
              <div class="truncate font-mono text-[11.5px] text-ink-3">{{ n.fqdn }}</div>
            </div>
          </div>
          <div class="min-w-0 text-[12.5px] max-lg:hidden">
            <div class="truncate text-ink-2">{{ locationOf(n.location)?.name }}</div>
            <div class="num text-[11.5px] text-ink-3">{{ n.status === 'unlinked' ? 'Never connected' : n.status === 'offline' ? `Last seen ${beat(n.heartbeat)}` : `Seen ${beat(n.heartbeat)}` }}</div>
          </div>
          <Usage class="max-lg:hidden" :value="cpuNow(n)" :text="`${cpuNow(n)}% of ${n.cores} cores`" :off="n.status === 'offline' || n.status === 'unlinked' || live" />
          <Usage class="max-lg:hidden" :value="memPct(n)" :text="`${Math.round(n.mem)} / ${n.memory} GB`" :off="!live && n.status === 'offline'" />
          <Usage class="max-lg:hidden" :value="diskPct(n)" :text="`${diskPct(n)}% of ${n.disk >= 1000 ? (n.disk / 1000).toFixed(1) + ' TB' : n.disk + ' GB'}`" />
          <div class="num text-[12.5px] max-lg:hidden">
            <div class="text-ink-2">{{ serversOn(n.id).length }}</div>
            <div class="text-[11.5px] text-ink-3">{{ portsUsed(n) }}/{{ portCount(n) }} ports</div>
          </div>
          <div class="text-[12.5px] max-lg:hidden">
            <div class="num font-mono text-[12px] text-ink-2">{{ n.daemon || '–' }}</div>
            <div v-if="!live && n.daemon !== latestDaemon" class="flex items-center gap-1 text-[11.5px] text-accent"><Ico name="update" class="text-[11px]" />Update</div>
            <div v-else class="text-[11.5px] text-ink-3">Latest</div>
          </div>
          <div class="flex items-center justify-end gap-3" @click.stop>
            <span class="num text-[12px] text-ink-3 lg:hidden">{{ serversOn(n.id).length }} servers</span>
            <Menu :items="items(n)" />
          </div>
          <div class="col-span-2 grid grid-cols-3 gap-4 lg:hidden">
            <Usage label="CPU" :value="cpuNow(n)" :text="`${cpuNow(n)}%`" :off="n.status === 'offline' || live" />
            <Usage label="Memory" :value="memPct(n)" :text="`${memPct(n)}%`" :off="!live && n.status === 'offline'" />
            <Usage label="Disk" :value="diskPct(n)" :text="`${diskPct(n)}%`" />
          </div>
        </div>
        <template #foot>
          <span class="num pl-2 text-[12px] text-ink-3">{{ nodes.reduce((a, n) => a + n.cores, 0) }} cores, {{ nodes.reduce((a, n) => a + n.memory, 0) }} GB of memory across {{ nodes.length }} nodes</span>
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

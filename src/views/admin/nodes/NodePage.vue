<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelHead from '../../../shell/admin/ui/SkelHead.vue'
import Tabs from '../../../shell/admin/ui/Tabs.vue'
import NodeOverview from './NodeOverview.vue'
import NodePorts from './NodePorts.vue'
import NodeServers from './NodeServers.vue'
import NodeConfig from './NodeConfig.vue'
import NodeMaint from './NodeMaint.vue'
import { go } from '../../../lib/app/route'
import { latestDaemon, locationOf, nodeOf, portCount, serversOn } from '../../../lib/admin/data'
import { goWith, sub, tab } from '../../../lib/admin/nav'
import { beat, nodeDot, nodeText } from '../../../lib/admin/ui'
import { live } from '../../../lib/api/client'

type T = 'overview' | 'ports' | 'servers' | 'configuration' | 'maintenance'
const id = sub.value
const node = computed(() => nodeOf(id))
const current = computed<T>({
  get: () => (['ports', 'servers', 'configuration', 'maintenance'].includes(tab.value) ? (tab.value as T) : 'overview'),
  set: (t) => go(`admin/nodes/${id}${t === 'overview' ? '' : `/${t}`}`),
})
const tabs = computed(() => {
  const n = node.value
  if (!n) return []
  return [
    { id: 'overview' as T, label: 'Overview' },
    { id: 'ports' as T, label: 'Ports', count: portCount(n) },
    { id: 'servers' as T, label: 'Servers', count: serversOn(n.id).length },
    { id: 'configuration' as T, label: 'Configuration' },
    { id: 'maintenance' as T, label: 'Maintenance', dot: !live && n.daemon !== latestDaemon ? 'bg-accent' : n.status === 'unlinked' ? 'bg-warn' : undefined },
  ]
})
const views = { overview: NodeOverview, ports: NodePorts, servers: NodeServers, configuration: NodeConfig, maintenance: NodeMaint }
</script>

<template>
  <div>
    <div v-if="!node" class="sheet mt-9">
      <Empty title="That node is gone" body="It may have been removed, or the link is wrong."><button class="btn btn-quiet" @click="go('admin/nodes')">Back to nodes</button></Empty>
    </div>
    <Loaded v-else :id="`admin-node-${id}`">
      <template #skeleton>
        <SkelHead back :actions="1" />
        <div class="flex h-10 items-end gap-5 border-b border-line pb-3"><Bone v-for="i in 5" :key="i" class="h-2.5 w-16" /></div>
        <div class="mt-5 grid gap-4">
          <div class="sheet grid h-[74px] grid-cols-4"><div v-for="i in 4" :key="i" class="grid content-center gap-2 px-4"><Bone class="h-2.5 w-16" /><Bone class="h-4 w-12" /></div></div>
          <div class="grid gap-4 lg:grid-cols-3"><div v-for="i in 3" :key="i" class="sheet h-[150px] p-4"><Bone class="h-2.5 w-20" /><Bone class="mt-14 h-12 w-full" /></div></div>
          <div class="sheet h-[180px]" />
        </div>
      </template>

      <PageHead :title="node.name" :back="{ n: 'Nodes', to: 'admin/nodes' }">
        <template #status>
          <span class="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium" :class="node.status === 'offline' || node.status === 'unlinked' ? 'text-bad' : node.status === 'online' ? 'text-ink-2' : 'text-warn'">
            <StateIcon :tone="nodeDot[node.status]" />{{ nodeText[node.status] }}
          </span>
        </template>
        <template #body>
          <span class="font-mono text-[12.5px]">{{ node.fqdn }}</span> · {{ [locationOf(node.location)?.name, locationOf(node.location)?.country].filter(Boolean).join(', ') }} · {{ node.status === 'unlinked' ? 'never connected' : node.status === 'offline' ? `last seen ${beat(node.heartbeat)}` : `seen ${beat(node.heartbeat)}` }}
        </template>
        <button class="btn btn-quiet" @click="goWith('admin/servers', { node: node.id })"><Ico name="gamepad" class="text-[15px]" />Servers</button>
        <button class="btn btn-primary" @click="go('new')"><Ico name="plus" class="text-[15px]" />Create server here</button>
      </PageHead>

      <div v-if="live && node.status === 'unlinked'" class="sheet mb-4 flex items-start gap-3 px-4 py-3.5">
        <Ico name="warning" class="mt-0.5 text-[15px] text-warn" />
        <div class="min-w-0 flex-1 text-[13px]">
          <div class="font-medium">This node has not connected yet</div>
          <div class="text-ink-2">Servers on it can’t start, stop or show files until the daemon connects. Make a token under Maintenance and run the command on the machine.</div>
        </div>
        <button class="btn btn-quiet h-8 shrink-0" @click="current = 'maintenance'">Connect it</button>
      </div>
      <Tabs v-model="current" :options="tabs" />
      <div class="mt-5">
        <Transition name="tab" mode="out-in">
          <component :is="views[current]" :key="current" :node="node" />
        </Transition>
      </div>
    </Loaded>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    transform 0.24s var(--ease-out-soft);
}
.tab-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.tab-leave-to {
  opacity: 0;
}
</style>

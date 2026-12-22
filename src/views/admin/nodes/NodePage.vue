<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref } from 'vue'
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
import NodeLogs from './NodeLogs.vue'
import NodeMaint from './NodeMaint.vue'
import { go } from '../../../lib/app/route'
import { canAdmin, run } from '../../../lib/api/admin'
import { nodesApi, useNode } from '../../../lib/api/admin-nodes'
import { goWith, sub, tab } from '../../../lib/admin/nav'
import { beat, nodeDot, nodeText } from '../../../lib/admin/ui'
import { connectionWords, keyFixedWords, passwordWords } from '../../../lib/admin/node-connection'
import { toast } from '../../../lib/toast'

const id = sub.value
const { node, error, gone, load, changed } = useNode(id)

const views = { overview: NodeOverview, ports: NodePorts, servers: NodeServers, configuration: NodeConfig, logs: NodeLogs, maintenance: NodeMaint }
type T = keyof typeof views
const current = computed<T>({
  get: () => tabs.value.find((t) => t.id === tab.value)?.id ?? 'overview',
  set: (t) => go(`admin/nodes/${id}${t === 'overview' ? '' : `/${t}`}`),
})
const tabs = computed<{ id: T; label: string; count?: number }[]>(() => [
  { id: 'overview', label: 'Overview' },
  { id: 'servers', label: 'Servers', count: node.value?.servers ?? 0 },
  { id: 'ports', label: 'Ports', count: node.value?.allocations.total ?? 0 },
  { id: 'configuration', label: 'Configuration' },
  { id: 'logs', label: 'Log' },
  ...(canAdmin('admin.nodes.edit') || canAdmin('admin.nodes.delete') ? [{ id: 'maintenance' as const, label: 'Maintenance' }] : []),
])
const seen = computed(() => (node.value?.lastSeenAt ? beat(Math.max(0, Math.round((Date.now() - Date.parse(node.value.lastSeenAt)) / 1000))) : ''))

type Note = { id: string; tone: 'bad' | 'warn' | 'good'; title: string; body: string; act?: { label: string; run: () => void } }
const sending = ref(false)
async function send() {
  if (sending.value) return
  sending.value = true
  const r = await run('Could not send the changes', () => nodesApi.sync(id))
  if (r) toast({ title: r.left ? `Sent ${r.sent}, ${r.left} still waiting` : 'The node has every change now', body: r.left ? 'The panel keeps trying.' : undefined, tone: r.left ? 'info' : undefined })
  await changed()
  sending.value = false
}
const held = computed(() => node.value?.connection?.why === 'offered' || (!!node.value?.connection?.proven && !node.value.connection.plainAllowed))
const notes = computed<Note[]>(() => {
  const n = node.value
  if (!n) return []
  const out: Note[] = []
  if (error.value) out.push({ id: 'lost', tone: 'warn', title: 'This page is not up to date', body: `${error.value} It keeps trying.` })
  if (!n.linked) out.push({ id: 'unlinked', tone: 'warn', title: 'This node has not connected yet', body: 'Make a token and run the command on the machine. Servers on it can not start, stop or show files until then.', act: { label: 'Connect it', run: () => (current.value = 'maintenance') } })
  else if (!n.online && !held.value) out.push({ id: 'offline', tone: 'bad', title: `The panel can not reach ${n.name}`, body: `${n.offlineSince ? `Since ${new Date(n.offlineSince).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}. ` : ''}Its servers may still be running. Check that the machine is on, that imperiumd runs on it, and that ${n.apiUrl ?? 'its address'} is open to the panel.` })
  if (n.maintenance) out.push({ id: 'maintenance', tone: 'warn', title: 'In maintenance', body: 'It gets no new servers, and owners can not start theirs. Servers that run keep running.', act: { label: 'Maintenance', run: () => (current.value = 'maintenance') } })
  if (n.online && n.containerRuntime === false) out.push({ id: 'docker', tone: 'bad', title: 'Docker is not running on it', body: 'No server on it can start until Docker is back.' })
  if (n.host?.disk && n.host.disk.totalMiB > 0 && n.host.disk.usedMiB / n.host.disk.totalMiB >= 0.9) out.push({ id: 'disk', tone: 'bad', title: 'Its disk is almost full', body: 'Servers, installs and backups fail when it is full. Delete old backups or move servers away.' })
  if (n.waiting) out.push({ id: 'waiting', tone: 'warn', title: n.waiting === 1 ? '1 change is waiting for it' : `${n.waiting} changes are waiting for it`, body: 'They are saved in the panel and go out as soon as the node takes them.', act: { label: sending.value ? 'Sending' : 'Send now', run: send } })
  const settings = { label: 'Configuration', run: () => (current.value = 'configuration') }
  const link = n.connection && connectionWords(n.connection)
  if (link && link.tone !== 'good') out.push({ id: 'connection', tone: link.tone, title: link.title, body: link.body, act: settings })
  if (n.connection?.keyFixed) out.push({ id: 'key', tone: keyFixedWords.tone, title: keyFixedWords.title, body: keyFixedWords.body, act: settings })
  const passwords = n.sftp?.passwords ?? 'safe'
  if (passwords !== 'safe') out.push({ id: 'passwords', tone: 'warn', title: passwordWords[passwords].title, body: passwordWords[passwords].body, act: settings })
  return out
})
</script>

<template>
  <div>
    <div v-if="gone" class="sheet mt-9">
      <Empty title="That node is gone" body="It was removed, or the link is wrong."><button class="btn btn-quiet" @click="go('admin/nodes')">Back to nodes</button></Empty>
    </div>
    <div v-else-if="!node && error" class="sheet mt-9">
      <Empty title="Can't load this node" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
    </div>
    <Loaded v-else :until="!!node">
      <template #skeleton>
        <SkelHead back :actions="1" />
        <div class="flex h-10 items-end gap-5 border-b border-line pb-3"><Bone v-for="i in 6" :key="i" class="h-2.5 w-16" /></div>
        <div class="mt-5 grid gap-4">
          <div class="sheet grid h-[74px] grid-cols-4"><div v-for="i in 4" :key="i" class="grid content-center gap-2 px-4"><Bone class="h-2.5 w-16" /><Bone class="h-4 w-12" /></div></div>
          <div class="sheet h-[300px]" />
        </div>
      </template>

      <template v-if="node">
        <PageHead :title="node.name" :back="{ n: 'Nodes', to: 'admin/nodes' }">
          <template #status>
            <span class="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium" :class="node.status === 'offline' ? 'text-bad' : 'text-ink-2'"><StateIcon :tone="nodeDot[node.status]" />{{ node.connection?.why === 'offered' ? 'Certificate changed' : nodeText[node.status] }}</span>
          </template>
          <template #body>
            <span class="font-mono text-[12.5px]">{{ node.fqdn }}</span>{{ node.location ? `, ${node.location.name}` : '' }}, {{ seen ? `last seen ${seen}` : 'never connected' }}
          </template>
          <button v-if="canAdmin('admin.servers.create')" class="btn btn-primary" :disabled="node.maintenance || !node.linked" @click="goWith('admin/servers/new', { node: node.id })"><Ico name="plus" class="text-[15px]" />Create server here</button>
        </PageHead>

        <section v-if="notes.length" class="sheet mb-4 p-1.5">
          <div class="inset divide-y divide-line">
            <div v-for="n in notes" :key="n.id" class="flex flex-wrap items-start gap-x-3 gap-y-3 px-4 py-3.5" :role="n.tone === 'bad' ? 'alert' : 'status'">
              <Ico name="warning" class="mt-[3px] text-[14px]" :class="n.tone === 'bad' ? 'text-bad' : 'text-warn'" />
              <div class="min-w-0 flex-1 basis-[220px]">
                <h2 class="text-[13.5px] font-medium tracking-[-0.01em]">{{ n.title }}</h2>
                <p class="mt-0.5 break-words text-[13px] leading-[19px] text-ink-2">{{ n.body }}</p>
              </div>
              <button v-if="n.act && canAdmin('admin.nodes.edit')" class="btn btn-quiet h-8" :disabled="n.id === 'waiting' && sending" @click="n.act.run">{{ n.act.label }}</button>
            </div>
          </div>
        </section>

        <Tabs v-model="current" :options="tabs" />
        <div class="mt-5">
          <Transition name="tab" mode="out-in">
            <component :is="views[current]" :key="current" :node="node" @changed="changed" />
          </Transition>
        </div>
      </template>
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

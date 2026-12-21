<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Check from '../../../shell/ui/Check.vue'
import Usage from '../../../shell/admin/ui/Usage.vue'
import MoveMany from '../servers/MoveMany.vue'
import MoveQueue from '../servers/MoveQueue.vue'
import { go } from '../../../lib/app/route'
import { canAdmin, type ApiNodeDetail } from '../../../lib/api/admin'
import { serversOn } from '../../../lib/admin/data'
import { sorted } from '../../../lib/admin/server-list'
import { gb, serverDot, serverText, softwareName } from '../../../lib/admin/ui'
import { useGrow } from '../../../lib/grow'

const props = defineProps<{ node: ApiNodeDetail }>()
const may = canAdmin('admin.servers.read')
const mayMove = canAdmin('admin.servers.edit')
const list = computed(() => sorted(serversOn(props.node.id), { key: 'name', down: false }))
const end = ref<HTMLElement>()
const rows = useGrow(list, end)
const picked = ref<Record<string, boolean>>({})
const chosen = computed(() => list.value.filter((s) => picked.value[s.id]))
const all = computed(() => list.value.length > 0 && chosen.value.length === list.value.length)
const setAll = (v: boolean) => (picked.value = Object.fromEntries(v ? list.value.map((s) => [s.id, true]) : []))
const moving = ref(false)
const what = computed(() => (chosen.value.length ? chosen.value : list.value))
const cols = '20px minmax(0,1.6fr) minmax(0,1fr) 110px minmax(0,1fr) 64px'
</script>

<template>
  <div>
    <MoveQueue />
    <Panel v-if="!may" flush><Empty title="Not part of your role" :body="`${node.servers} ${node.servers === 1 ? 'server is' : 'servers are'} on this node. Ask an admin for the Servers area to see them.`" /></Panel>
    <Panel v-else flush>
      <template #head><h2 class="h2">Servers on {{ node.name }}</h2><span class="num text-[12.5px] text-ink-2">{{ list.length }}</span></template>
      <template #actions><button v-if="list.length && mayMove" class="btn btn-quiet" @click="moving = true"><Ico name="swap" class="text-[14px]" />{{ chosen.length ? `Move ${chosen.length} away` : 'Move all away' }}</button></template>
      <Empty v-if="!list.length" title="No servers here" :body="node.servers ? 'The list is still loading.' : 'New servers go to the node with the most room in the location people pick.'" />
      <template v-else>
        <div class="ahead items-center gap-4 border-b border-line px-4 py-2 text-[12px] text-ink-2" :style="{ '--cols': cols }">
          <Check :model-value="all" :indeterminate="chosen.length > 0" aria-label="Select all" @update:model-value="setAll" /><span>Server</span><span>Owner</span><span>Status</span><span>Memory</span><span class="text-right">Port</span>
        </div>
        <div v-for="s in rows" :key="s.id" class="arow hov cursor-pointer items-center gap-4 border-b border-line px-4 py-2.5 last:border-b-0" :style="{ '--cols': cols }" @click="go(`admin/servers/${s.id}`)">
          <span class="max-md:hidden" @click.stop><Check v-model="picked[s.id]" :aria-label="`Select ${s.name}`" /></span>
          <span class="flex min-w-0 items-center gap-3">
            <ServerIcon :game="s.game" :loader="s.software" :size="24" />
            <span class="min-w-0"><button class="block max-w-full truncate text-left text-[13px] font-medium" @click.stop="go(`admin/servers/${s.id}`)">{{ s.name }}</button><span class="block truncate text-[12px] text-ink-2">{{ s.templateName || softwareName(s.game, s.software) }}</span></span>
          </span>
          <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ s.ownerName }}</span>
          <span class="flex items-center gap-2 text-[12.5px]"><StateIcon :tone="serverDot[s.status]" />{{ serverText[s.status] }}</span>
          <Usage class="max-md:hidden" :value="s.status === 'running' && s.memory ? (s.memUsed / s.memory) * 100 : 0" :text="s.status === 'running' ? `${gb(s.memUsed)}${s.memory ? ` of ${gb(s.memory)}` : ''}` : s.memory ? gb(s.memory) : 'No limit'" />
          <span class="num text-right font-mono text-[12px] text-ink-2 max-md:hidden">{{ s.port || '' }}</span>
        </div>
        <div ref="end" />
      </template>
      <template v-if="list.length" #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">Turn on maintenance before you empty a node, so no new servers land on it.</span></template>
    </Panel>
    <MoveMany v-if="moving" :list="what" @close="moving = false" @started="((moving = false), (picked = {}))" />
  </div>
</template>

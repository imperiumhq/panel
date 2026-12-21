<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref } from 'vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import { go } from '../../../lib/app/route'
import { serversOn, userOf, type AdminNode } from '../../../lib/admin/data'
import { serverDot, serverText, softwareName } from '../../../lib/admin/ui'
import { useGrow } from '../../../lib/grow'

const props = defineProps<{ node: AdminNode }>()
const list = computed(() => serversOn(props.node.id))
const more = ref<HTMLElement>()
const rows = useGrow(list, more)
const cols = 'minmax(0,1.6fr) minmax(0,1fr) 110px minmax(0,1fr) 80px'
</script>

<template>
  <Panel flush>
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Servers on {{ node.name }}</h2>
      <span class="num text-[12.5px] text-ink-3">{{ list.length }}</span>
    </template>
    <Empty v-if="!list.length" title="No servers here yet" body="New servers are placed on the least busy node in the location you pick." />
    <template v-else>
      <div class="hidden items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3 md:grid" :style="{ gridTemplateColumns: cols }">
        <span>Server</span><span>Owner</span><span>Status</span><span>Memory</span><span class="text-right">Port</span>
      </div>
      <div>
        <button v-for="s in rows" :key="s.id" class="srow grid w-full items-center gap-5 border-b border-line px-4 py-2.5 text-left last:border-b-0 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" :style="{ '--cols': cols }" @click="go(`admin/servers/${s.id}`)">
          <span class="flex min-w-0 items-center gap-3">
            <ServerIcon :game="s.game" :loader="s.software" :size="24" />
            <span class="min-w-0">
              <span class="block truncate text-[13px] font-medium">{{ s.name }}</span>
              <span class="block truncate text-[12px] text-ink-3">{{ softwareName(s.game, s.software) }} {{ s.version }}</span>
            </span>
          </span>
          <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ userOf(s.owner)?.name }}</span>
          <span class="flex items-center gap-2 text-[12.5px]"><StateIcon :tone="serverDot[s.status]" />{{ serverText[s.status] }}</span>
          <span class="num text-[12.5px] text-ink-2 max-md:hidden">{{ s.memory }} GB</span>
          <span class="num text-right font-mono text-[12px] text-ink-2 max-md:hidden">{{ s.port }}</span>
        </button>
      </div>
      <div ref="more" />
    </template>
  </Panel>
</template>

<style scoped>
.srow {
  grid-template-columns: minmax(0, 1fr) auto;
}
@media (min-width: 768px) {
  .srow {
    grid-template-columns: var(--cols);
  }
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Stats from '../../../shell/admin/ui/Stats.vue'
import Meter from '../../../shell/ui/Meter.vue'
import { ago } from '../../../lib/app/data'
import { diskPct, memPct, portCount, portsUsed, serversOn, type AdminNode } from '../../../lib/admin/data'
import { canAdmin } from '../../../lib/api/admin'
import { useAudit } from '../../../lib/api/admin-audit'
import { auditIcon, beat, nodeText, usageTone } from '../../../lib/admin/ui'

const props = defineProps<{ node: AdminNode }>()
const n = computed(() => props.node)
const off = computed(() => n.value.status === 'offline' || n.value.status === 'unlinked')
const dash = (v: string | number) => (v === '' || v === 0 ? '–' : String(v))
const { items } = useAudit(() => ({ action: 'nodes', target: n.value.name, limit: 20 }))
const events = computed(() => items.value.filter((a) => a.target === n.value.name).slice(0, 5))
const minutes = (at: Date) => Math.max(0, Math.round((Date.now() - at.getTime()) / 60_000))
const memAlloc = computed(() => serversOn(n.value.id).reduce((a, s) => a + s.memory, 0))
</script>

<template>
  <div class="grid gap-4">
    <section class="sheet overflow-hidden">
      <Stats
        :items="[
          { k: 'Status', v: nodeText[n.status], tone: off ? 'text-bad' : '' },
          { k: 'Heartbeat', v: beat(n.heartbeat), tone: off ? 'text-bad' : '' },
          { k: 'Servers', v: serversOn(n.id).length, sub: `${n.memory ? Math.round((memAlloc / n.memory) * 100) : 0}% of memory given out` },
          { k: 'Ports', v: portsUsed(n), sub: `of ${portCount(n)} in use` },
        ]"
      />
    </section>

    <div class="grid gap-4 lg:grid-cols-1">
      <Panel flush>
        <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Memory and disk</h2></template>
        <div class="grid gap-5 px-4 py-4">
          <div>
            <div class="mb-2 flex items-baseline justify-between text-[12.5px]"><span class="text-ink-2">Memory given to servers</span><span class="num font-medium">{{ `${Math.round(n.mem * 10) / 10} / ${n.memory} GB` }}</span></div>
            <Meter :value="memPct(n)" />
          </div>
          <div>
            <div class="mb-2 flex items-baseline justify-between text-[12.5px]"><span class="text-ink-2">Disk given to servers</span><span class="num font-medium">{{ n.diskUsed }} / {{ n.disk }} GB</span></div>
            <span class="relative block h-1 overflow-hidden rounded-full well-fill"><span class="absolute inset-y-0 left-0 rounded-full" :class="usageTone(diskPct(n))" :style="{ width: `${diskPct(n)}%` }" /></span>
            <div class="num mt-1.5 text-[11.5px] text-ink-3">{{ n.disk - n.diskUsed }} GB free</div>
          </div>
        </div>
      </Panel>
    </div>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel title="Hardware" flush>
        <dl class="divide-y divide-line text-[13px]">
          <div v-for="[k, v] in [['Processor', n.cpuModel || n.cores ? [n.cpuModel, n.cores ? `${n.cores} cores` : ''].filter(Boolean).join(', ') : '–'], ['Memory', `${n.memory} GB`], ['Disk', `${n.disk} GB`], ['System', [n.os, n.kernel && `kernel ${n.kernel}`].filter(Boolean).join(', ') || '–'], ['Public IP', dash(n.ip)], ['Daemon', n.daemon ? `imperiumd ${n.daemon}` : 'Not connected yet']]" :key="k" class="flex h-10 items-center gap-4 px-4">
            <dt class="w-28 shrink-0 text-ink-3">{{ k }}</dt>
            <dd class="min-w-0 flex-1 truncate" :class="(k === 'Public IP' || k === 'Daemon') && 'font-mono text-[12px]'">{{ v }}</dd>
          </div>
        </dl>
      </Panel>
      <Panel v-if="canAdmin('admin.audit')" title="Recent events" flush>
        <div v-if="!events.length" class="px-4 py-10 text-center text-[12.5px] text-ink-3">Nothing has happened on this node lately.</div>
        <div v-for="a in events" :key="a.id" class="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
          <Ico :name="auditIcon[a.kind]" class="mt-0.5 text-[15px]" :class="a.danger ? 'text-bad' : 'text-ink-3'" />
          <div class="min-w-0 flex-1 text-[13px]">
            <div class="truncate"><span class="font-medium">{{ a.who }}</span><span class="text-ink-2">{{ ' ' + a.text }}</span><span v-if="a.target" class="font-medium">{{ ' ' + a.target }}</span></div>
            <div v-if="a.changes.length" class="num truncate text-[12px] text-ink-3">{{ a.changes.map((x) => `${x.name}: ${x.to}`).join(' · ') }}</div>
          </div>
          <span class="num shrink-0 text-[12px] text-ink-3">{{ ago(minutes(a.at)) }}</span>
        </div>
      </Panel>
    </div>
  </div>
</template>

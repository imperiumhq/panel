<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Bars from '../../../shell/admin/ui/Bars.vue'
import Stats from '../../../shell/admin/ui/Stats.vue'
import Meter from '../../../shell/ui/Meter.vue'
import { ago } from '../../../lib/app/data'
import { audit, cpuNow, diskPct, memPct, portCount, portsUsed, serversOn, type AdminNode } from '../../../lib/admin/data'
import { auditIcon, beat, nodeText, usageTone } from '../../../lib/admin/ui'
import { live } from '../../../lib/api/client'

const props = defineProps<{ node: AdminNode }>()
const n = computed(() => props.node)
const off = computed(() => n.value.status === 'offline' || n.value.status === 'unlinked')
const dash = (v: string | number) => (v === '' || v === 0 ? '–' : String(v))
const events = computed(() => audit.filter((a) => a.target === n.value.name || (a.meta ?? []).some(([, v]) => v.includes(n.value.name))).slice(0, 5))
const mbps = (v: number) => `${(v * 9.4).toFixed(0)} Mb/s`
const memAlloc = computed(() => serversOn(n.value.id).reduce((a, s) => a + s.memory, 0))
</script>

<template>
  <div class="grid gap-4">
    <section class="sheet overflow-hidden">
      <Stats
        :items="[
          live ? { k: 'Status', v: nodeText[n.status], tone: off ? 'text-bad' : '' } : { k: 'Uptime', v: off ? 'Down' : n.uptime ? `${n.uptime} days` : 'Just now', tone: off ? 'text-bad' : '' },
          { k: 'Heartbeat', v: beat(n.heartbeat), tone: off ? 'text-bad' : '' },
          { k: 'Servers', v: serversOn(n.id).length, sub: live ? `${n.memory ? Math.round((memAlloc / n.memory) * 100) : 0}% of memory given out` : `${serversOn(n.id).filter((s) => s.status === 'running').length} running` },
          { k: 'Ports', v: portsUsed(n), sub: `of ${portCount(n)} in use` },
        ]"
      />
    </section>

    <div class="grid gap-4" :class="live ? 'lg:grid-cols-1' : 'lg:grid-cols-3'">
      <Panel v-if="!live" flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">CPU</h2>
          <span class="num text-[12.5px] text-ink-3">{{ n.cores }} cores</span>
        </template>
        <template #actions><span class="num pr-1.5 text-[17px] font-semibold tracking-[-0.02em]">{{ off ? '–' : `${cpuNow(n)}%` }}</span></template>
        <div class="px-4 pb-3 pt-4">
          <Bars :values="off ? n.cpu.map(() => 0) : n.cpu" :h="64" :tone="cpuNow(n) > 85 ? 'bg-bad' : cpuNow(n) > 70 ? 'bg-warn' : 'bg-accent'" />
          <div class="mt-2 flex justify-between text-[11.5px] text-ink-3"><span>80 s ago</span><span>Now</span></div>
        </div>
      </Panel>
      <Panel v-if="!live" flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Network</h2>
        </template>
        <template #actions><span class="num pr-1.5 text-[12.5px] text-ink-2">{{ off ? '–' : `↓ ${mbps(n.netIn.at(-1) ?? 0)}  ↑ ${mbps(n.netOut.at(-1) ?? 0)}` }}</span></template>
        <div class="px-4 pb-3 pt-4">
          <Bars :values="n.netOut" :h="32" tone="bg-accent" />
          <Bars :values="n.netIn" :h="32" tone="bg-ink-3" class="mt-[2px] [transform:scaleY(-1)]" />
          <div class="mt-2 flex justify-between text-[11.5px] text-ink-3"><span class="flex items-center gap-1.5"><i class="size-2 rounded-[2px] bg-accent" />Out</span><span class="flex items-center gap-1.5"><i class="size-2 rounded-[2px] bg-ink-3" />In</span></div>
        </div>
      </Panel>
      <Panel flush>
        <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Memory and disk</h2></template>
        <div class="grid gap-5 px-4 py-4">
          <div>
            <div class="mb-2 flex items-baseline justify-between text-[12.5px]"><span class="text-ink-2">{{ live ? 'Memory given to servers' : 'Memory in use' }}</span><span class="num font-medium">{{ off && !live ? '–' : `${Math.round(n.mem * 10) / 10} / ${n.memory} GB` }}</span></div>
            <Meter :value="off && !live ? 0 : memPct(n)" />
            <div v-if="!live" class="num mt-1.5 text-[11.5px] text-ink-3">{{ memAlloc }} GB given to servers{{ n.overMem ? `, ${n.overMem}% overallocation allowed` : '' }}</div>
          </div>
          <div>
            <div class="mb-2 flex items-baseline justify-between text-[12.5px]"><span class="text-ink-2">{{ live ? 'Disk given to servers' : 'Disk' }}</span><span class="num font-medium">{{ n.diskUsed }} / {{ n.disk }} GB</span></div>
            <span class="relative block h-1 overflow-hidden rounded-full well-fill"><span class="absolute inset-y-0 left-0 rounded-full" :class="usageTone(diskPct(n))" :style="{ width: `${diskPct(n)}%` }" /></span>
            <div class="num mt-1.5 text-[11.5px] text-ink-3">{{ n.disk - n.diskUsed }} GB free</div>
          </div>
        </div>
      </Panel>
    </div>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel title="Hardware" flush>
        <dl class="divide-y divide-line text-[13px]">
          <div v-for="[k, v] in live ? [['Processor', n.cpuModel || n.cores ? [n.cpuModel, n.cores ? `${n.cores} cores` : ''].filter(Boolean).join(', ') : '–'], ['Memory', `${n.memory} GB`], ['Disk', `${n.disk} GB`], ['System', [n.os, n.kernel && `kernel ${n.kernel}`].filter(Boolean).join(', ') || '–'], ['Public IP', dash(n.ip)], ['Daemon', n.daemon ? `imperiumd ${n.daemon}` : 'Not connected yet']] : [['Processor', `${n.cpuModel}, ${n.cores} cores`], ['Memory', `${n.memory} GB`], ['Disk', `${n.disk >= 1000 ? (n.disk / 1000).toFixed(1) + ' TB' : n.disk + ' GB'} NVMe`], ['System', `${n.os}, kernel ${n.kernel}`], ['Public IP', n.ip], ['Daemon', `imperiumd ${n.daemon}`]]" :key="k" class="flex h-10 items-center gap-4 px-4">
            <dt class="w-28 shrink-0 text-ink-3">{{ k }}</dt>
            <dd class="min-w-0 flex-1 truncate" :class="(k === 'Public IP' || k === 'Daemon') && 'font-mono text-[12px]'">{{ v }}</dd>
          </div>
        </dl>
      </Panel>
      <Panel title="Recent events" flush>
        <div v-if="!events.length" class="px-4 py-10 text-center text-[12.5px] text-ink-3">Nothing has happened on this node lately.</div>
        <div v-for="a in events" :key="a.id" class="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
          <Ico :name="auditIcon[a.kind]" class="mt-0.5 text-[15px]" :class="a.danger ? 'text-bad' : 'text-ink-3'" />
          <div class="min-w-0 flex-1 text-[13px]">
            <div class="truncate"><span class="font-medium">{{ a.who === 'System' ? 'Imperium' : a.who }}</span><span class="text-ink-2">{{ ' ' + a.text }}</span><span v-if="a.target" class="font-medium">{{ ' ' + a.target }}</span></div>
            <div v-if="a.meta" class="num truncate text-[12px] text-ink-3">{{ a.meta.map(([k, v]) => `${k}: ${v}`).join(' · ') }}</div>
          </div>
          <span class="num shrink-0 text-[12px] text-ink-3">{{ ago(a.at) }}</span>
        </div>
      </Panel>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import Select from '../../components/ui/Select.vue'
import Field from '../../shell/ui/Field.vue'
import { gameLabel, gameOf, nodes } from '../../lib/app/games'
import { chosen } from '../../lib/api/create'
import { left } from '../../lib/api/limits'
import { draft } from '../../lib/app/newserver'

const g = computed(() => gameOf(draft.game)!)
const sw = computed(() => chosen(draft))
const node = computed(() => nodes.find((n) => n.id === draft.node)!)

const own = computed(() => ({ memory: left('memoryMiB') / 1024, cpu: left('cpuPct') / 100, disk: left('diskMiB') / 1024 }))
const over = (k: 'memory' | 'cpu' | 'disk') => draft[k] > own.value[k]

const sliders = computed(() => [
  { k: 'memory' as const, label: 'Memory', min: g.value.kind && g.value.kind !== 'game' ? 0.5 : 1, max: 32, step: 0.5, total: node.value.memory, free: node.value.memory - node.value.memUsed },
  { k: 'cpu' as const, label: 'CPU', min: 1, max: 16, step: 1, total: node.value.cpu, free: node.value.cpu - node.value.cpuUsed },
  { k: 'disk' as const, label: 'Disk', min: g.value.kind && g.value.kind !== 'game' ? 1 : 5, max: 200, step: g.value.kind && g.value.kind !== 'game' ? 1 : 5, total: node.value.disk, free: node.value.disk - node.value.diskUsed },
])
const pct = (v: number, min: number, max: number) => `${((v - min) / (max - min)) * 100}%`
const fmt = (k: string, v: number) => (k === 'cpu' ? `${v} ${v === 1 ? 'core' : 'cores'}` : `${v} GB`)

const nodeOpts = computed(() =>
  nodes.map((n) => ({ value: n.id, label: n.name, hint: `${n.memory - n.memUsed} GB free`, dot: n.memory - n.memUsed < 20 ? 'bg-warn' : 'bg-good' })),
)

const tip = computed(() => {
  const s = draft.software
  if (s === 'velocity') return 'A proxy only passes players along, so it needs very little.'
  if (s === 'neoforge' || s === 'forge') return 'Big modpacks like All the Mods want 10 GB or more.'
  if (g.value.id === 'minecraft') return `${sw.value?.name} runs 20 players well on 6 GB and 3 cores.`
  if (g.value.id === 'rust') return 'Rust maps use a lot of memory. 12 GB suits a 3500 map with 100 players.'
  if (g.value.id === 'palworld') return 'Palworld needs 16 GB for a busy 16 player world.'
  if (g.value.id === 'discord') return 'Most bots stay under 300 MB. Raise it for music or AI bots.'
  if (g.value.kind && g.value.kind !== 'game') return 'This is a starting point. Raise it if it runs out.'
  return `This is a starting point for ${gameLabel(g.value)}. You can change it later.`
})

function setNode(id: string) {
  draft.node = id
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-6">
    <div class="grid gap-5">
      <Field v-for="s in sliders" :key="s.k" :label="s.label" :error="over(s.k) ? `You have ${fmt(s.k, +Math.max(0, own[s.k]).toFixed(1))} left of what you may use.` : draft[s.k] > s.free ? `Only ${fmt(s.k, s.free)} free on ${node.name}.` : undefined">
        <template #aside><span class="num text-[11.5px] text-ink-3">{{ fmt(s.k, s.free) }} free</span></template>
        <div class="flex h-8 items-center gap-4">
          <input v-model.number="draft[s.k]" type="range" :min="s.min" :max="s.max" :step="s.step" class="range min-w-0 flex-1" :style="{ '--p': pct(draft[s.k], s.min, s.max) }" />
          <span class="num w-[64px] text-right text-[13px] font-medium">{{ fmt(s.k, draft[s.k]) }}</span>
        </div>
      </Field>
      <p class="-mt-1 text-[12px] leading-[17px] text-ink-3">{{ tip }}</p>
    </div>

    <div class="grid gap-3 border-t border-line pt-5">
      <Field label="Node">
        <Select :model-value="draft.node" :options="nodeOpts" class="h-9" @update:model-value="setNode($event as string)" />
      </Field>
      <dl class="grid grid-cols-1 gap-3 text-[12px] sm:grid-cols-3 sm:gap-4">
        <div v-for="s in sliders" :key="s.k">
          <dt class="flex justify-between gap-2 text-ink-3"><span>{{ s.label }}</span><span class="num text-ink-2">{{ fmt(s.k, Math.max(0, +(s.free - draft[s.k]).toFixed(1))) }} left</span></dt>
          <dd class="relative mt-1.5 block h-1 overflow-hidden rounded-full well-fill">
            <span class="absolute inset-y-0 left-0 rounded-full bg-ink-2" :style="{ width: `${(1 - s.free / s.total) * 100}%` }" />
            <span
              class="absolute inset-y-0 rounded-full transition-[width] duration-300"
              :class="draft[s.k] > s.free ? 'bg-bad' : 'bg-accent'"
              :style="{
                left: `${(1 - s.free / s.total) * 100}%`,
                width: `${Math.min(s.free, draft[s.k]) / s.total * 100}%`,
              }"
            />
          </dd>
        </div>
      </dl>
      <p class="text-[12px] leading-[17px] text-ink-3">{{ node.name }} in {{ node.where }}. The highlighted part is this server.</p>
    </div>
  </div>
</template>

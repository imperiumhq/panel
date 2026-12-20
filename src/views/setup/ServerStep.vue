<script setup lang="ts">
import RadioDot from '../../shell/ui/RadioDot.vue'
import { computed } from 'vue'
import LoaderIcon from '../../components/ui/LoaderIcon.vue'
import Select from '../../components/ui/Select.vue'
import Field from '../../shell/ui/Field.vue'
import { setup } from '../../lib/app/setup'

const s = setup.server
const templates = [
  { id: 'paper', n: 'Paper', d: 'Fast, runs plugins' },
  { id: 'purpur', n: 'Purpur', d: 'Paper with more options' },
  { id: 'fabric', n: 'Fabric', d: 'Light mods' },
  { id: 'neoforge', n: 'NeoForge', d: 'Big modpacks' },
  { id: 'folia', n: 'Folia', d: 'Many cores, many players' },
  { id: 'forge', n: 'Forge', d: 'Older modpacks' },
  { id: 'quilt', n: 'Quilt', d: 'Fabric mods and more' },
  { id: 'velocity', n: 'Velocity', d: 'Proxy for a network' },
]
const pct = computed(() => `${((s.memory - 1) / 31) * 100}%`)
const portOk = computed(() => /^\d+$/.test(s.port) && +s.port >= 25565 && +s.port <= 25600)
</script>

<template>
  <div class="grid gap-6">
    <div class="grid gap-2.5">
      <span class="text-[12.5px] font-medium text-ink-2">Template</span>
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          v-for="t in templates"
          :key="t.id"
          class="relative rounded-[var(--r-inner)] p-3 text-left transition-[box-shadow,background-color] duration-200"
          :class="s.template === t.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,var(--color-ground))] shadow-[inset_0_0_0_1.5px_var(--color-accent)]' : 'opt-idle'"
          @click="s.template = t.id"
        >
          <RadioDot class="absolute right-2.5 top-2.5" :on="s.template === t.id" />
          <LoaderIcon :name="t.id" :size="30" />
          <span class="mt-2.5 block text-[13px] font-medium">{{ t.n }}</span>
          <span class="block truncate text-[11.5px] text-ink-3">{{ t.d }}</span>
        </button>
      </div>
    </div>

    <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
      <Field label="Server name"><input v-model="s.name" class="field h-9" /></Field>
      <Field label="Version">
        <Select
          model-value="1.21.4"
          class="h-9"
          mono
          :options="[
            { value: '1.21.4', label: '1.21.4', hint: 'Latest' },
            { value: '1.21.1', label: '1.21.1' },
            { value: '1.20.6', label: '1.20.6' },
            { value: '1.20.1', label: '1.20.1' },
          ]"
        />
      </Field>
    </div>

    <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
      <Field label="Memory">
        <div class="flex h-9 items-center gap-4">
          <input v-model.number="s.memory" type="range" min="1" max="32" class="range min-w-0 flex-1" :style="{ '--p': pct }" />
          <span class="num w-[52px] text-right text-[13px] font-medium">{{ s.memory }} GB</span>
        </div>
      </Field>
      <Field label="Port" :ok="portOk ? 'Free on this node' : undefined" :error="portOk ? undefined : 'Pick one from 25565 to 25600.'">
        <input v-model="s.port" class="field num h-9 font-mono text-[12.5px]" inputmode="numeric" />
      </Field>
    </div>
    <p class="-mt-3 text-[12px] text-ink-3">{{ 128 - s.memory }} GB left on {{ setup.node.name }} for more servers.</p>
  </div>
</template>

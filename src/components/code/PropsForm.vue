<script setup lang="ts">
import McServerIcon from '../ui/McServerIcon.vue'
import { computed } from 'vue'
import Ico from '../Ico.vue'
import Seg from '../ui/Seg.vue'
import Toggle from '../ui/Toggle.vue'
import Select from '../ui/Select.vue'
import { getProp, setProp } from '../../lib/code'
import { properties } from '../../lib/data'
import { health } from '../../lib/api/health'
import { current } from '../../lib/app/data'

const props = defineProps<{ original: string }>()
const text = defineModel<string>({ required: true })

const groups = [
  { name: 'Joining', keys: ['motd', 'max-players', 'white-list', 'online-mode'] },
  { name: 'Gameplay', keys: ['difficulty', 'gamemode', 'pvp', 'allow-flight', 'spawn-protection'] },
  { name: 'World', keys: ['view-distance', 'simulation-distance', 'level-seed'] },
]

const meta = Object.fromEntries(properties.map((p) => [p.key, p]))
const val = (k: string) => getProp(text.value, k)
const was = (k: string) => getProp(props.original, k)
const set = (k: string, v: string) => (text.value = setProp(text.value, k, v))

const gmHints: Record<string, string> = { survival: 'Gather, build and stay alive', creative: 'Unlimited blocks, can fly', adventure: 'Can\'t break or place blocks', spectator: 'Fly through everything, invisible' }

const motd = computed(() => val('motd'))
const slots = computed(() => val('max-players'))
</script>

<template>
  <div class="scroll-thin h-full overflow-y-auto">
    <div class="border-b border-line px-5 pb-5 pt-4">
      <div class="mb-2.5 text-[12px] text-ink-3">How it looks in the server list</div>
      <div class="flex items-center gap-3 rounded-[var(--r-inner)] bg-[#1d1d1b] px-3 py-2.5 font-mono text-[12.5px] leading-[18px] text-white">
        <McServerIcon class="size-10" />
        <span class="min-w-0 flex-1">
          <span class="flex items-baseline justify-between gap-3">
            <span>{{ current().name }}</span>
            <span class="flex items-center gap-2 text-[#aaa]">
              {{ health.players ?? '?' }}/{{ slots }}
              <span class="flex items-end gap-[1.5px]">
                <i v-for="b in 5" :key="b" class="w-[2px] bg-[#55ff55]" :style="{ height: `${b * 2 + 1}px` }" />
              </span>
            </span>
          </span>
          <span class="block truncate text-[#aaa]">{{ motd || 'A Minecraft Server' }}</span>
        </span>
      </div>
    </div>

    <section v-for="g in groups" :key="g.name" class="border-b border-line last:border-b-0">
      <h3 class="px-5 pb-1 pt-4 text-[13px] font-semibold tracking-[-0.01em]">{{ g.name }}</h3>
      <div class="px-2 pb-2">
        <div v-for="k in g.keys" :key="k" class="group flex min-h-[52px] items-center gap-4 rounded-[var(--r-inner)] px-3 py-2 transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_3%,transparent)]">
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2 text-[13px] font-medium">
              {{ meta[k].label }}
              <span v-if="val(k) !== was(k)" class="size-1.5 rounded-full bg-accent" title="Changed" />
            </span>
            <span class="block truncate text-[12px] text-ink-3">
              <template v-if="val(k) !== was(k)">Was {{ meta[k].kind === 'bool' ? (was(k) === 'true' ? 'on' : 'off') : was(k) }}</template>
              <template v-else>{{ meta[k].hint || k }}</template>
            </span>
          </span>
          <button v-if="val(k) !== was(k)" class="icon-btn size-7 opacity-0 transition-opacity group-hover:opacity-100" title="Put it back" @click="set(k, was(k))">
            <Ico name="undo" class="text-[14px]" />
          </button>
          <Toggle v-if="meta[k].kind === 'bool'" :model-value="val(k) === 'true'" @update:model-value="(v: boolean) => set(k, String(v))" />
          <Seg
            v-else-if="k === 'difficulty'"
            :model-value="val(k)"
            :options="meta[k].options!.map((o: string) => ({ id: o, label: o[0].toUpperCase() + o.slice(1) }))"
            @update:model-value="(v: string) => set(k, v)"
          />
          <Select
            v-else-if="meta[k].kind === 'select'"
            :model-value="val(k)"
            class="w-[150px]"
            :options="meta[k].options!.map((o: string) => ({ value: o, label: o[0].toUpperCase() + o.slice(1), hint: gmHints[o] }))"
            :menu-width="230"
            align="right"
            @update:model-value="(v) => set(k, String(v))"
          />
          <span v-else-if="meta[k].kind === 'range'" class="flex w-[190px] items-center gap-3">
            <input :value="val(k)" type="range" :min="meta[k].min" :max="meta[k].max" class="range min-w-0 flex-1" :style="{ '--p': `${((+val(k) - meta[k].min!) / (meta[k].max! - meta[k].min!)) * 100}%` }" @input="set(k, ($event.target as HTMLInputElement).value)" />
            <span class="num w-14 text-right text-[12.5px] font-medium">{{ val(k) }} <span class="font-normal text-ink-3">ch</span></span>
          </span>
          <input
            v-else
            :value="val(k)"
            :type="meta[k].kind === 'number' ? 'number' : 'text'"
            class="field"
            :class="meta[k].kind === 'number' ? 'num w-20 text-right' : k === 'level-seed' ? 'num w-[220px] font-mono text-[12px]' : 'w-[240px]'"
            @input="set(k, ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </section>
  </div>
</template>

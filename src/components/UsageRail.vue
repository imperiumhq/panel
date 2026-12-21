<script setup lang="ts">
import { computed } from 'vue'
import DotMatrix from './DotMatrix.vue'
import Ring from './Ring.vue'
import Spark from './Spark.vue'
import TickMeter from './TickMeter.vue'
import Bone from './skel/Bone.vue'
import Line from './skel/Line.vue'
import Loaded from './skel/Loaded.vue'
import { current as latest, limits, samples, state } from '../lib/runtime'
import { current as server } from '../lib/app/data'
import { health, live, stale } from '../lib/api/health'
import { hasPlayers } from '../lib/features'
import { tweaks } from '../lib/tweaks'

const none = { t: 0, cpu: 0, mem: 0, players: 0, rx: 0, tx: 0 }
const current = computed(() => (live() || stale() ? latest.value : none))
const cpuValues = computed(() => samples.value.map((s) => s.cpu))
const recent = computed(() => cpuValues.value.slice(-36))
const cpuAvg = computed(() => recent.value.reduce((a, b) => a + b, 0) / Math.max(1, recent.value.length))
const cpuPeak = computed(() => Math.max(...recent.value, 0))
const memPeak = computed(() => Math.max(...samples.value.map((s) => s.mem), 0))
const net = computed(() => samples.value.slice(-40))
const netBars = computed(() => samples.value.slice(-28))
const memBlocks = 8
const cpuTop = computed(() => limits.cpu || Math.max(100, Math.ceil(cpuPeak.value / 100) * 100))
const memTop = computed(() => limits.memGiB || Math.max(1, Math.ceil(memPeak.value * 1.25)))
const diskTop = computed(() => limits.diskGiB || Math.max(1, Math.ceil(state.diskGiB * 1.25)))
const gib = (n: number) => +n.toFixed(1)

const heads = ['#6b4f3a', '#e0b07a', '#3b6fd8', '#7a9a3c', '#c2543d', '#5b3f8c', '#2f8f83', '#d99a2b']
const headColor = (name: string) => heads[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % heads.length]
</script>

<template>
  <aside class="sheet p-1.5">
    <header class="flex h-11 items-center justify-between pl-3 pr-2">
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Usage</h2>
      <span v-if="stale()" class="text-[12.5px] text-ink-2">From before the connection dropped</span>
      <span v-else-if="health.checked && !live()" class="text-[12.5px] text-ink-2">Not running</span>
    </header>
    <Loaded>
      <template #skeleton>
        <div class="inset divide-y divide-line">
          <div class="p-4">
            <div v-if="tweaks.cpu === 'ring'" class="flex items-center gap-4">
              <Bone class="size-[84px] shrink-0 !rounded-full" />
              <div class="min-w-0 flex-1">
                <div class="text-[13px] text-ink-2">CPU</div>
                <Line class="w-20 text-[12px]" />
                <Line class="w-16 text-[12px]" />
                <Bone class="mt-2 h-[26px] w-full" />
              </div>
            </div>
            <template v-else>
              <div class="flex items-baseline justify-between">
                <span class="text-[13px] text-ink-2">CPU</span>
                <Line class="w-12 text-[12px]" />
              </div>
              <div class="mb-3 mt-0.5 text-[28px] leading-tight"><span class="flex h-[1.25em] items-center"><Bone class="h-[0.7em] w-24" /></span></div>
              <Bone v-if="tweaks.cpu === 'matrix'" class="w-full" :style="{ aspectRatio: '357 / 87' }" />
              <Bone v-else class="h-[88px] w-full" />
              <div class="mt-2.5 flex justify-between text-[12px]">
                <Line class="w-16" />
                <Line class="w-36" />
              </div>
            </template>
          </div>

          <div class="p-4">
            <div v-if="tweaks.memory === 'ring'" class="flex items-center gap-4">
              <Bone class="size-16 shrink-0 !rounded-full" />
              <div>
                <div class="text-[13px] text-ink-2">Memory</div>
                <Line class="w-28 text-[15px]" />
                <Line class="w-20 text-[12px]" />
              </div>
            </div>
            <template v-else>
              <div class="flex items-baseline justify-between">
                <span class="text-[13px] text-ink-2">Memory</span>
                <Line class="w-24 text-[13px]" />
              </div>
              <div class="mt-3">
                <Bone class="w-full" :class="tweaks.memory === 'ticks' ? 'h-5' : tweaks.memory === 'bar' ? 'h-2.5' : 'h-6'" />
              </div>
              <Line class="mt-2 w-44 text-[12px]" />
            </template>
          </div>

          <div class="p-4">
            <div class="flex items-baseline justify-between">
              <span class="text-[13px] text-ink-2">Disk</span>
              <Line class="w-24 text-[13px]" />
            </div>
            <div class="mt-3">
              <Bone class="w-full" :class="tweaks.memory === 'ticks' ? 'h-5' : 'h-2.5'" />
            </div>
          </div>

          <div class="p-4">
            <div class="flex items-baseline justify-between">
              <span class="text-[13px] text-ink-2">Network</span>
              <Line class="w-32 text-[12.5px]" />
            </div>
            <Bone class="mt-3 w-full" :class="tweaks.network === 'mirror' ? 'h-12' : 'h-[52px]'" />
          </div>

          <div class="p-4">
            <div class="flex items-baseline justify-between">
              <span class="text-[13px] text-ink-2">Online now</span>
              <Line class="w-12 text-[13px]" />
            </div>
            <div class="mt-3 flex flex-wrap gap-1.5">
              <Bone v-for="p in state.online" :key="p" class="size-7" />
              <Line v-if="!state.online.length" class="w-28 text-[12.5px]" />
            </div>
          </div>
        </div>
      </template>
      <div class="inset divide-y divide-line transition-opacity" :class="stale() && 'opacity-50'">
        <div class="p-4">
          <template v-if="tweaks.cpu === 'ring'">
            <div class="flex items-center gap-4">
              <Ring :value="current.cpu" :max="cpuTop" :size="84" :stroke="8" :label="`${current.cpu.toFixed(0)}%`" />
              <div class="min-w-0 flex-1">
                <div class="text-[13px] text-ink-2">CPU</div>
                <div class="num mt-0.5 text-[12px] text-ink-3">Average {{ cpuAvg.toFixed(0) }}%</div>
                <div class="num text-[12px] text-ink-3">Peak {{ cpuPeak.toFixed(0) }}%</div>
                <div class="relative mt-2"><Spark :values="recent" :max="cpuTop" :h="26" mode="line" /></div>
              </div>
            </div>
          </template>
          <template v-else>
            <div class="flex items-baseline justify-between">
              <span class="text-[13px] text-ink-2">CPU</span>
              <span class="num text-[12px] text-ink-3">{{ limits.cpu ? `of ${limits.cpu}%` : 'no limit' }}</span>
            </div>
            <div class="num mb-3 mt-0.5 text-[28px] font-semibold leading-tight tracking-[-0.03em]">{{ current.cpu.toFixed(1) }}<span class="text-[16px] text-ink-3">%</span></div>
            <DotMatrix v-if="tweaks.cpu === 'matrix'" :values="cpuValues" :max="cpuTop" />
            <div v-else-if="tweaks.cpu === 'spark'" class="relative"><Spark :values="cpuValues.slice(-60)" :max="cpuTop" :h="88" mode="area" /></div>
            <div v-else-if="tweaks.cpu === 'pulse'" class="relative"><Spark :values="cpuValues.slice(-60)" :max="cpuTop" :h="88" mode="pulse" /></div>
            <div v-else class="flex h-[88px] items-end gap-[3px]">
              <span
                v-for="(v, i) in cpuValues.slice(-40)"
                :key="i"
                class="flex-1 rounded-t-[2px] transition-[height] duration-300"
                :class="i === 39 ? 'bg-accent' : v / cpuTop > 0.85 ? 'bg-warn' : 'bg-accent/35'"
                :style="{ height: `${Math.max(3, (v / cpuTop) * 100)}%` }"
              />
            </div>
            <div class="num mt-2.5 flex justify-between text-[12px] text-ink-3">
              <span>{{ tweaks.cpu === 'matrix' ? '36s ago' : '1 min ago' }}</span>
              <span>Average {{ cpuAvg.toFixed(0) }}%, peak {{ cpuPeak.toFixed(0) }}%</span>
            </div>
          </template>
        </div>

        <div class="p-4">
          <div v-if="tweaks.memory === 'ring'" class="flex items-center gap-4">
            <Ring :value="current.mem" :max="memTop" :size="64" :stroke="6" />
            <div>
              <div class="text-[13px] text-ink-2">Memory</div>
              <div class="num text-[15px] font-semibold">{{ current.mem.toFixed(2) }} GiB <span class="text-[13px] font-normal text-ink-3">{{ limits.memGiB ? `of ${gib(limits.memGiB)}` : 'used' }}</span></div>
              <div class="num text-[12px] text-ink-3">Peak {{ memPeak.toFixed(2) }} GiB</div>
            </div>
          </div>
          <template v-else>
            <div class="flex items-baseline justify-between">
              <span class="text-[13px] text-ink-2">Memory</span>
              <span class="num text-[13px]"><span class="font-semibold">{{ current.mem.toFixed(2) }} GiB</span> <span class="text-ink-3">{{ limits.memGiB ? `of ${gib(limits.memGiB)}` : 'used' }}</span></span>
            </div>
            <div class="mt-3">
              <TickMeter v-if="tweaks.memory === 'ticks'" :value="current.mem" :max="memTop" :peak="memPeak" />
              <div v-else-if="tweaks.memory === 'bar'" class="well-fill relative h-2.5 rounded-full">
                <span class="absolute inset-y-0 left-0 rounded-full bg-accent transition-[width] duration-500" :style="{ width: `${(current.mem / memTop) * 100}%` }" />
                <span class="absolute -inset-y-1 w-[2px] rounded-full bg-ink" :style="{ left: `${(memPeak / memTop) * 100}%` }" />
              </div>
              <div v-else class="flex gap-1">
                <span v-for="b in memBlocks" :key="b" class="well-fill relative h-6 flex-1 overflow-hidden rounded-[var(--r-sm)]">
                  <span
                    class="absolute inset-y-0 left-0 bg-accent transition-[width] duration-500"
                    :style="{ width: `${Math.max(0, Math.min(1, (current.mem / memTop) * memBlocks - (b - 1))) * 100}%` }"
                  />
                </span>
              </div>
            </div>
            <div class="num mt-2 text-[12px] text-ink-3">Peak {{ memPeak.toFixed(2) }} GiB in the last 2 minutes</div>
          </template>
        </div>

        <div class="p-4">
          <div class="flex items-baseline justify-between">
            <span class="text-[13px] text-ink-2">Disk</span>
            <span class="num text-[13px]"><span class="font-semibold">{{ state.diskGiB }} GiB</span> <span class="text-ink-3">{{ limits.diskGiB ? `of ${gib(limits.diskGiB)}` : 'used' }}</span></span>
          </div>
          <div class="mt-3">
            <TickMeter v-if="tweaks.memory === 'ticks'" :value="state.diskGiB" :max="diskTop" />
            <div v-else class="well-fill relative h-2.5 overflow-hidden rounded-full">
              <span class="absolute inset-y-0 left-0 rounded-full bg-accent" :style="{ width: `${(state.diskGiB / diskTop) * 100}%` }" />
            </div>
          </div>
        </div>

        <div class="p-4">
          <div class="flex items-baseline justify-between">
            <span class="text-[13px] text-ink-2">Network</span>
            <span class="num flex gap-3 text-[12.5px]">
              <span><span class="text-accent">↓</span> {{ current.rx.toFixed(0) }} KiB/s</span>
              <span><span class="text-ink-3">↑</span> {{ current.tx.toFixed(0) }} KiB/s</span>
            </span>
          </div>
          <div v-if="tweaks.network === 'mirror'" class="mt-3 flex h-12 items-center gap-[3px]">
            <div v-for="s in netBars" :key="s.t" class="flex h-full flex-1 flex-col justify-center gap-px">
              <span class="mx-auto w-full rounded-t-[2px] bg-accent transition-all duration-300" :style="{ height: `${Math.min(100, s.rx / 2.4)}%`, maxHeight: '50%', opacity: 0.35 + (s.rx / 240) * 0.65 }" />
              <span class="mx-auto w-full rounded-b-[2px] bg-ink-3/60 transition-all duration-300" :style="{ height: `${Math.min(100, s.tx / 1.8)}%`, maxHeight: '50%' }" />
            </div>
          </div>
          <div v-else class="relative mt-3">
            <Spark :values="net.map((s) => s.rx)" :second="net.map((s) => s.tx)" :max="240" :h="52" :mode="tweaks.network === 'area' ? 'area' : 'line'" />
          </div>
        </div>

        <div v-if="hasPlayers(server().game)" class="p-4">
          <div class="flex items-baseline justify-between">
            <span class="text-[13px] text-ink-2">Online now</span>
            <span class="num text-[13px] font-semibold">{{ !live() ? 0 : (health.players ?? 'Not known') }} <span v-if="limits.slots && (!live() || health.players !== null)" class="font-normal text-ink-2">of {{ limits.slots }}</span></span>
          </div>
          <div class="mt-3 flex flex-wrap gap-1.5">
            <span v-for="p in state.online" :key="p" class="group relative">
              <span class="block size-7 rounded-[var(--r-sm)] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]" :style="{ background: `linear-gradient(${headColor(p)} 0 38%, #e7b88a 38% 100%)` }" />
              <span class="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[var(--r-sm)] bg-ink px-2 py-1 text-[11.5px] text-ground opacity-0 transition-opacity group-hover:opacity-100">{{ p }}</span>
            </span>
            <span v-if="!state.online.length" class="text-[12.5px] text-ink-2">{{ !live() ? 'The server is not running.' : health.players === null ? 'The game did not say who is online.' : health.players ? 'The game does not share names.' : 'Nobody is online.' }}</span>
          </div>
        </div>
      </div>
    </Loaded>
  </aside>
</template>

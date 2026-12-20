<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Select from '../../components/ui/Select.vue'
import Cmd from '../../shell/ui/Cmd.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import { setup } from '../../lib/app/setup'

const n = setup.node
const phase = ref<'wait' | 'shake' | 'ok'>(n.connected ? 'ok' : 'wait')
const left = ref(30 * 60)
const timers: ReturnType<typeof setTimeout>[] = []
let tick: ReturnType<typeof setInterval> | undefined

const host = computed(() => setup.domain || 'panel.example.com')
const cmd = computed(() => `curl -fsSL https://${host.value}/install/node | sudo sh -s -- --token imp_nd_7Hq2xV9kLp3Rw`)
const clock = computed(() => `${Math.floor(left.value / 60)}:${String(left.value % 60).padStart(2, '0')}`)

const specs = [
  { k: 'CPU', v: 'AMD Ryzen 9 7950X3D', s: '16 cores, 32 threads' },
  { k: 'Memory', v: '128 GB', s: 'DDR5, 121 GB free' },
  { k: 'Disk', v: '2 × 1.92 TB NVMe', s: 'RAID 1, 1.7 TB free' },
  { k: 'System', v: 'Debian 12', s: 'Kernel 6.1, imperiumd 0.4.2' },
]

function wait() {
  timers.push(setTimeout(() => (phase.value = 'shake'), 5200))
  timers.push(
    setTimeout(() => {
      phase.value = 'ok'
      n.connected = true
    }, 6600),
  )
}

onMounted(() => {
  if (!n.connected) wait()
  tick = setInterval(() => left.value > 0 && left.value--, 1000)
})
onBeforeUnmount(() => {
  timers.forEach(clearTimeout)
  clearInterval(tick)
})
</script>

<template>
  <div class="grid grid-cols-1 gap-5">
    <div class="grid gap-4 sm:grid-cols-2">
      <Field label="Node name"><input v-model="n.name" class="field h-9" /></Field>
      <Field label="Location">
        <Select
          v-model="n.location"
          class="h-9"
          :options="[
            { value: 'eu-central', label: 'Germany', hint: 'eu-central' },
            { value: 'eu-north', label: 'Finland', hint: 'eu-north' },
            { value: 'us-east', label: 'United States, east', hint: 'us-east' },
            { value: 'us-west', label: 'United States, west', hint: 'us-west' },
            { value: 'ap-south', label: 'Singapore', hint: 'ap-south' },
          ]"
        />
      </Field>
    </div>

    <div class="grid grid-cols-1 gap-2">
      <div class="flex items-baseline justify-between gap-3">
        <span class="text-[12.5px] font-medium text-ink-2">Run this on the machine</span>
        <span class="num font-mono text-[11.5px] text-ink-3">Expires in {{ clock }}</span>
      </div>
      <Cmd :text="cmd" />
      <p class="text-[12px] leading-[17px] text-ink-3">It installs Docker if needed, then the Imperium daemon. Debian, Ubuntu, Rocky and Alma all work.</p>
    </div>

    <Transition name="swap" mode="out-in">
      <div v-if="phase !== 'ok'" key="wait" class="flex items-center gap-3.5 rounded-[var(--r-inner)] bg-surface px-4 py-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
        <span class="relative grid size-4 shrink-0 place-items-center">
          <span v-if="phase === 'wait'" class="breathe absolute size-4 rounded-full bg-accent/25" />
          <span v-if="phase === 'wait'" class="relative size-1.5 rounded-full bg-accent" />
          <Spin v-else :size="15" class="text-accent" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-[13.5px] font-medium">{{ phase === 'wait' ? 'Waiting for your node' : 'Found it, saying hello' }}</span>
          <span class="block text-[12.5px] text-ink-3">{{ phase === 'wait' ? 'This page updates as soon as it connects.' : 'Checking the hardware and opening ports.' }}</span>
        </span>
      </div>
      <div v-else key="ok" class="overflow-hidden rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <div class="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <span class="grid size-[18px] place-items-center rounded-full bg-good text-white"><Ico name="check" class="text-[11px]" /></span>
          <span class="text-[13.5px] font-medium">{{ n.name }} is connected</span>
          <span class="ml-auto hidden font-mono text-[11.5px] text-ink-3 sm:block">198.51.100.33</span>
        </div>
        <dl class="grid grid-cols-2 sm:grid-cols-4">
          <div v-for="(s, i) in specs" :key="s.k" class="spec border-line px-4 py-3" :class="[i % 2 === 0 && 'border-r', i < 2 && 'max-sm:border-b', i === 1 && 'sm:border-r', i === 2 && 'sm:border-r']" :style="{ '--i': i }">
            <dt class="text-[12px] text-ink-3">{{ s.k }}</dt>
            <dd class="mt-0.5 truncate text-[13px] font-medium">{{ s.v }}</dd>
            <dd class="truncate text-[11.5px] text-ink-3">{{ s.s }}</dd>
          </div>
        </dl>
        <p class="border-t border-line px-4 py-2.5 text-[12px] text-ink-3">Ports <span class="font-mono text-ink-2">25565–25600</span> are ready for servers on this node.</p>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.breathe {
  animation: breathe 1.8s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}
@keyframes breathe {
  50% {
    transform: scale(1.7);
    opacity: 0;
  }
}
.spec {
  animation: spec 0.5s var(--ease-out-soft) calc(var(--i) * 70ms + 120ms) both;
}
@keyframes spec {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.24s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.swap-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.swap-leave-to {
  opacity: 0;
}
</style>

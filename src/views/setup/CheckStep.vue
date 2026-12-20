<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive } from 'vue'
import Ico from '../../components/Ico.vue'
import Spin from '../../shell/ui/Spin.vue'
import { setup } from '../../lib/app/setup'
import { toast } from '../../lib/toast'

type Row = { n: string; ok: string; warn?: string; fix?: string; state: 'wait' | 'run' | 'ok' | 'warn' | 'fixing' }
const rows = reactive<Row[]>([
  { n: 'Database', ok: 'PostgreSQL 16.4', state: 'wait' },
  { n: 'Cache', ok: 'Redis 7.4', state: 'wait' },
  { n: 'Storage', ok: '412 GB free', state: 'wait' },
  { n: 'Time sync', ok: 'chrony, 3 ms off', state: 'wait' },
  { n: 'Swap', ok: '2 GB swap file', warn: 'Swap is off', fix: 'Without swap the panel can stop when memory runs low. We can add a 2 GB swap file for you.', state: 'wait' },
  { n: 'Outbound mail', ok: 'Port 587 open', state: 'wait' },
  { n: 'Container runtime', ok: 'Docker 27.3', state: 'wait' },
])
const timers: ReturnType<typeof setTimeout>[] = []

function run() {
  setup.checks = 'running'
  rows.forEach((r) => (r.state = 'wait'))
  rows.forEach((r, i) => {
    timers.push(setTimeout(() => (r.state = 'run'), 260 + i * 340))
    timers.push(setTimeout(() => (r.state = r.warn && !setup.swapFixed ? 'warn' : 'ok'), 820 + i * 340))
  })
  timers.push(setTimeout(() => (setup.checks = 'done'), 900 + rows.length * 340))
}

function fix(r: Row) {
  r.state = 'fixing'
  timers.push(
    setTimeout(() => {
      r.state = 'ok'
      setup.swapFixed = true
      toast({ title: 'Added a 2 GB swap file', body: 'It stays on after a reboot.' })
    }, 1600),
  )
}

onMounted(() => {
  if (setup.checks === 'done') rows.forEach((r) => (r.state = r.warn && !setup.swapFixed ? 'warn' : 'ok'))
  else run()
})
onBeforeUnmount(() => timers.forEach(clearTimeout))
defineExpose({ run })
</script>

<template>
  <div class="overflow-hidden rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
    <div v-for="r in rows" :key="r.n" class="border-b border-line last:border-b-0">
      <div class="flex h-11 items-center gap-3 px-3.5">
        <span class="grid size-[18px] shrink-0 place-items-center">
          <span v-if="r.state === 'wait'" class="size-1.5 rounded-full bg-edge" />
          <Spin v-else-if="r.state === 'run' || r.state === 'fixing'" :size="15" class="text-ink-3" />
          <span v-else-if="r.state === 'ok'" class="pop grid size-[18px] place-items-center rounded-full bg-good text-white"><Ico name="check" class="text-[11px]" /></span>
          <Ico v-else name="warning" class="pop text-[16px] text-warn" />
        </span>
        <span class="text-[13.5px] transition-colors" :class="r.state === 'wait' ? 'text-ink-3' : 'text-ink'">{{ r.n }}</span>
        <span class="ml-auto truncate pl-3 font-mono text-[12px] transition-colors" :class="r.state === 'warn' ? 'text-warn' : 'text-ink-3'">
          {{ r.state === 'ok' ? r.ok : r.state === 'warn' ? r.warn : r.state === 'run' ? 'Checking' : r.state === 'fixing' ? 'Fixing' : '' }}
        </span>
      </div>
      <div v-if="r.state === 'warn' || r.state === 'fixing'" class="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-3.5 pb-3.5 pl-[44px]">
        <p class="min-w-[220px] flex-1 text-[12.5px] leading-[18px] text-ink-2">{{ r.fix }}</p>
        <button class="btn btn-quiet h-8" :disabled="r.state === 'fixing'" @click="fix(r)">
          <Spin v-if="r.state === 'fixing'" :size="13" />
          <Ico v-else name="wrench" class="text-[14px]" />
          Fix it
        </button>
      </div>
    </div>
  </div>
  <p class="mt-4 text-[12.5px] leading-[18px] text-ink-3">
    {{ setup.checks === 'done' ? (rows.some((r) => r.state === 'warn') ? 'One thing to look at. You can still continue.' : 'Everything looks good.') : 'This takes a few seconds.' }}
  </p>
</template>

<style scoped>
.pop {
  animation: pop 0.36s var(--ease-spring) both;
}
@keyframes pop {
  from {
    transform: scale(0.6);
    opacity: 0;
  }
}
</style>

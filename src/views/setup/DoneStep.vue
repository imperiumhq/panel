<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import LoaderIcon from '../../components/ui/LoaderIcon.vue'
import Spin from '../../shell/ui/Spin.vue'
import { setup } from '../../lib/app/setup'

const emit = defineEmits<{ jump: [i: number] }>()
const ready = ref(false)
const pct = ref(0)
let t: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  t = setInterval(() => {
    pct.value = Math.min(100, pct.value + 3 + Math.random() * 8)
    if (pct.value >= 100) {
      clearInterval(t)
      ready.value = true
    }
  }, 160)
})
onBeforeUnmount(() => clearInterval(t))

const rows = [
  { k: 'Address', v: () => `https://${setup.domain || 'panel.example.com'}`, mono: true, step: 3 },
  { k: 'Admin', v: () => setup.admin.email || setup.admin.user || 'Not set', step: 2 },
  { k: 'Email', v: () => (setup.mail === 'skip' ? 'Skipped for now' : setup.mail === 'resend' ? 'Resend' : `SMTP, ${setup.smtp.host || 'not set'}`), step: 4 },
  { k: 'Node', v: () => `${setup.node.name}, 16 cores, 128 GB`, step: 5 },
]
</script>

<template>
  <div class="grid gap-5">
    <div class="flex items-center gap-3.5 rounded-[var(--r-inner)] px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
      <LoaderIcon :name="setup.server.template" :size="36" />
      <div class="min-w-0 flex-1">
        <div class="truncate text-[14px] font-semibold tracking-[-0.01em]">{{ setup.server.name }}</div>
        <div class="flex items-center gap-1.5 text-[12.5px]" :class="ready ? 'text-good' : 'text-ink-3'">
          <template v-if="ready"><span class="size-1.5 rounded-full bg-good" />Ready to start</template>
          <template v-else><Spin :size="12" /><span class="num">Installing, {{ Math.round(pct) }}%</span></template>
        </div>
      </div>
      <span class="hidden text-right font-mono text-[12px] text-ink-3 sm:block">{{ setup.domain ? `play.${setup.domain.split('.').slice(-2).join('.')}` : 'play.example.com' }}<br />{{ setup.server.memory }} GB · port {{ setup.server.port }}</span>
    </div>
    <div v-if="!ready" class="relative -mt-3 h-[3px] overflow-hidden rounded-full well-fill">
      <span class="absolute inset-y-0 left-0 rounded-full bg-accent transition-[width] duration-200" :style="{ width: `${pct}%` }" />
    </div>

    <dl class="divide-y divide-line rounded-[var(--r-inner)] text-[13px] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div v-for="r in rows" :key="r.k" class="flex items-center gap-4 px-4 py-2.5">
        <dt class="w-[72px] shrink-0 text-ink-3">{{ r.k }}</dt>
        <dd class="min-w-0 flex-1 truncate" :class="r.mono && 'font-mono text-[12.5px]'">{{ r.v() }}</dd>
        <button class="shrink-0 text-[12.5px] text-ink-3 hover:text-ink" @click="emit('jump', r.step)">Edit</button>
      </div>
    </dl>

    <p class="flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-3"><Ico name="info" class="mt-px text-[14px]" />You can change all of this later in Admin. Invite people from the server's Settings.</p>
  </div>
</template>

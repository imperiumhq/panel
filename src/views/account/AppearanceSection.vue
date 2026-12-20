<script setup lang="ts">
import RadioDot from '../../shell/ui/RadioDot.vue'
import { ref } from 'vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import Seg from '../../components/ui/Seg.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Card from '../../shell/ui/Card.vue'
import { openCustomize } from '../../lib/app/ui'
import { tweaks } from '../../lib/tweaks'
import { live } from '../../lib/api/client'

const themes: { id: 'light' | 'dark' | 'system'; n: string; d: string; i: IconRole }[] = [
  { id: 'light', n: 'Light', d: 'Bright and crisp', i: 'sun' },
  { id: 'dark', n: 'Dark', d: 'Easy on the eyes at night', i: 'moon' },
  { id: 'system', n: 'Match system', d: 'Follows your device', i: 'monitor' },
]
const clock24 = ref(true)
const calm = ref(false)
</script>

<template>
  <div class="grid gap-4">
    <Card title="Theme" :body="live ? 'Saved to your account, so it follows you to every device.' : 'Saved on this device.'">
      <div class="grid gap-2.5 sm:grid-cols-3" role="radiogroup">
        <button
          v-for="t in themes"
          :key="t.id"
          role="radio"
          :aria-checked="tweaks.theme === t.id"
          class="relative rounded-[var(--r-inner)] px-3.5 pb-3.5 pt-3 text-left transition-[box-shadow,background-color] duration-200"
          :class="tweaks.theme === t.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,var(--color-ground))] shadow-[0_0_0_1.5px_var(--color-accent)]' : 'opt-idle'"
          @click="tweaks.theme = t.id"
        >
          <RadioDot class="absolute right-3 top-3" :on="tweaks.theme === t.id" />
          <Ico :name="t.i" class="text-[18px]" :class="tweaks.theme === t.id ? 'text-accent' : 'text-ink-3'" />
          <span class="mt-3 block text-[13.5px] font-medium">{{ t.n }}</span>
          <span class="block text-[12.5px] text-ink-3">{{ t.d }}</span>
        </button>
      </div>
    </Card>

    <Card title="Layout" flush>
      <ul class="divide-y divide-line">
        <li class="flex flex-wrap items-center gap-3 px-5 py-3.5">
          <div class="min-w-0 flex-1">
            <div class="text-[13.5px] font-medium">Density</div>
            <div class="text-[12.5px] text-ink-3">How tall rows and menu items are</div>
          </div>
          <Seg v-model="tweaks.density" :options="[{ id: 'compact', label: 'Compact' }, { id: 'cozy', label: 'Cozy' }, { id: 'roomy', label: 'Roomy' }]" />
        </li>
        <li class="flex items-center gap-3 px-5 py-3.5">
          <div class="min-w-0 flex-1">
            <div class="text-[13.5px] font-medium">Use 24-hour time</div>
            <div class="text-[12.5px] text-ink-3">In logs, schedules and the console</div>
          </div>
          <Toggle v-model="clock24" />
        </li>
        <li class="flex items-center gap-3 px-5 py-3.5">
          <div class="min-w-0 flex-1">
            <div class="text-[13.5px] font-medium">Reduce motion</div>
            <div class="text-[12.5px] text-ink-3">Fewer animations across the panel</div>
          </div>
          <Toggle v-model="calm" />
        </li>
      </ul>
      <template #foot>
        <span class="min-w-0 flex-1 text-[12.5px] leading-[18px] text-ink-3">More options: accent, fonts, corners, sidebar and charts.</span>
        <button class="btn btn-quiet" @click="openCustomize"><Ico name="palette" class="text-[14px]" />Open Customize<span class="kbd ml-0.5">.</span></button>
      </template>
    </Card>
  </div>
</template>

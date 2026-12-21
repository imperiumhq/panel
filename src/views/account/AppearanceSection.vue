<script setup lang="ts">
import RadioDot from '../../shell/ui/RadioDot.vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import Seg from '../../components/ui/Seg.vue'
import Card from '../../shell/ui/Card.vue'
import { openCustomize } from '../../lib/app/ui'
import { tweaks } from '../../lib/tweaks'
import ThemeSwatch from '../../components/plugins/ThemeSwatch.vue'
import { computed } from 'vue'
import { themeAllow, themeState } from '../../lib/plugins/theme'
import { canChange, canCustomize, customizeGroups, lockedNote } from '../../lib/customize'

const packs = computed(() => themeState.choices)
const fallback = computed(() => themeState.fallback)
const choices = computed(() => [
  { id: '', n: fallback.value ? `Panel default, ${fallback.value.name}` : 'Panel default', t: fallback.value },
  ...packs.value.filter((t) => t.id !== fallback.value?.id).map((t) => ({ id: t.id, n: t.name, t })),
  ...(fallback.value && !themeAllow.only.length ? [{ id: 'none', n: 'Imperium', t: null }] : []),
])

const someLocked = computed(() => customizeGroups.some((g) => !canChange(g)))
const more = computed(() => (someLocked.value ? 'More options in Customize. Some are set by your admin.' : 'More options: accent, fonts, corners, sidebar and charts.'))

const themes: { id: 'light' | 'dark' | 'system'; n: string; d: string; i: IconRole }[] = [
  { id: 'light', n: 'Light', d: 'Bright and crisp', i: 'sun' },
  { id: 'dark', n: 'Dark', d: 'Easy on the eyes at night', i: 'moon' },
  { id: 'system', n: 'Match system', d: 'Follows your device', i: 'monitor' },
]
</script>

<template>
  <div class="grid gap-4">
    <Card v-if="canChange('mode')" title="Theme" body="Saved to your account, so it follows you to every device.">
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

    <Card v-if="packs.length && canChange('themes')" title="Panel theme" body="Colours, fonts and corners from a theme your admin installed." flush>
      <ul class="divide-y divide-line" role="radiogroup" aria-label="Panel theme">
        <li v-for="c in choices" :key="c.id">
          <button role="radio" :aria-checked="tweaks.themePackage === c.id" class="flex w-full items-center gap-3 px-5 py-3 text-left" @click="tweaks.themePackage = c.id">
            <RadioDot :on="tweaks.themePackage === c.id" class="shrink-0" />
            <ThemeSwatch :theme="c.t" />
            <span class="min-w-0 truncate text-[13.5px] font-medium">{{ c.n }}</span>
          </button>
        </li>
      </ul>
    </Card>

    <Card v-if="canChange('shape')" title="Layout" flush>
      <ul class="divide-y divide-line">
        <li class="flex flex-wrap items-center gap-3 px-5 py-3.5">
          <div class="min-w-0 flex-1">
            <div class="text-[13.5px] font-medium">Density</div>
            <div class="text-[12.5px] text-ink-3">How tall rows and menu items are</div>
          </div>
          <Seg v-model="tweaks.density" :options="[{ id: 'compact', label: 'Compact' }, { id: 'cozy', label: 'Cozy' }, { id: 'roomy', label: 'Roomy' }]" />
        </li>
      </ul>
      <template #foot>
        <span class="min-w-0 flex-1 text-[12.5px] leading-[18px] text-ink-3">{{ more }}</span>
        <button class="btn btn-quiet" @click="openCustomize"><Ico name="palette" class="text-[14px]" />Open Customize<span class="kbd ml-0.5">.</span></button>
      </template>
    </Card>
    <Card v-else-if="canCustomize" class="pb-[18px]" title="Customize" :body="more">
      <template #actions><button class="btn btn-quiet" @click="openCustomize"><Ico name="palette" class="text-[14px]" />Open Customize<span class="kbd ml-0.5">.</span></button></template>
    </Card>
    <p v-if="!canCustomize" class="text-[13px] text-ink-2">{{ lockedNote }}. The panel looks the same for everyone.</p>
  </div>
</template>

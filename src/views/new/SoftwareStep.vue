<script setup lang="ts">
import { computed } from 'vue'
import Select from '../../components/ui/Select.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Field from '../../shell/ui/Field.vue'
import Pick from './Pick.vue'
import { gameOf, softwareOf } from '../../lib/app/games'
import { draft, pickSoftware } from '../../lib/app/newserver'

const g = computed(() => gameOf(draft.game)!)
const sw = computed(() => softwareOf(g.value, draft.software))
const cards = computed(() => g.value.software.every((s) => s.loader || s.img))
const versions = computed(() => (sw.value?.versions ?? []).map((v, i) => ({ value: v, label: v, hint: i === 0 ? 'Latest' : undefined })))
const label = computed(() => (g.value.id === 'discord' ? `${sw.value?.name} version` : g.value.id === 'minecraft' && draft.software !== 'velocity' ? 'Minecraft version' : 'Version'))
const hint = computed(() => {
  if (g.value.id === 'minecraft' && draft.software !== 'velocity') return 'Players need this version or one ViaVersion can bridge.'
  if (g.value.id === 'rust') return 'Staging gets next month’s update early.'
  if (g.value.id === 'discord') return 'Your code is pulled from Git or uploaded after this.'
  return undefined
})
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-6">
    <div v-if="cards" class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <Pick v-for="(s, i) in g.software" :key="s.id" :on="draft.software === s.id" :i="i" @click="pickSoftware(s.id)">
        <ServerIcon :game="draft.game" :loader="s.id" :size="30" />
        <span class="mt-2.5 block text-[13.5px] font-medium leading-[18px]">{{ s.name }}</span>
        <span class="mt-0.5 block text-[12px] leading-[16px] text-ink-3">{{ s.desc }}</span>
      </Pick>
    </div>
    <div v-else class="grid gap-2">
      <Pick v-for="(s, i) in g.software" :key="s.id" row :on="draft.software === s.id" :i="i" @click="pickSoftware(s.id)">
        <span class="min-w-0 flex-1">
          <span class="block text-[13.5px] font-medium leading-[18px]">{{ s.name }}</span>
          <span class="block text-[12px] leading-[17px] text-ink-3">{{ s.desc }}</span>
        </span>
      </Pick>
    </div>

    <div class="grid gap-4 border-t border-line pt-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-start">
      <Field :label="label">
        <Select v-model="draft.version" :options="versions" class="h-9" mono />
      </Field>
      <p v-if="hint" class="text-[12px] leading-[17px] text-ink-3 sm:pt-[30px]">{{ hint }}</p>
    </div>
  </div>
</template>

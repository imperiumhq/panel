<script setup lang="ts">
import { computed } from 'vue'
import Panel from '../../components/ui/Panel.vue'
import Spin from '../../shell/ui/Spin.vue'
import { discard, groupName, im } from './store'
import type { ImportView } from './types'

const props = defineProps<{ view: ImportView }>()

const p = computed(() => props.view.progress)
const heading = computed(() => ({ reading: 'Reading the old panel', importing: 'Importing', undoing: 'Undoing the import' })[props.view.state as 'reading' | 'importing' | 'undoing'])
const about = computed(
  () =>
    ({
      reading: 'Nothing is changed yet. When this is done, you see what can come over.',
      importing: 'Servers keep running on the old machines. You can close this page, the import goes on.',
      undoing: 'Only what the import made is removed. Nothing changes on the old panel or its machines.',
    })[props.view.state as 'reading' | 'importing' | 'undoing'],
)
const share = computed(() => {
  if (!p.value || !p.value.parts) return null
  if (props.view.state === 'reading' && !p.value.total) return null
  return Math.min(1, (p.value.part + (p.value.total ? p.value.done / p.value.total : 0)) / p.value.parts)
})
const line = computed(() => {
  if (!p.value) return 'Starting'
  const { step, detail, done, total } = p.value
  if (step === 'reading') return detail ? `Reading ${detail.replace(/_/g, ' ')}` : 'Reading'
  if (step === 'saving') return 'Preparing'
  if (step === 'undo') return 'Removing what was made'
  return `${groupName(step)}${total ? `, ${Math.min(done + 1, total)} of ${total}` : ''}${detail ? `: ${detail}` : ''}`
})
</script>

<template>
  <Panel>
    <div class="flex items-start gap-3" aria-live="polite">
      <Spin class="mt-[3px] shrink-0 text-accent" />
      <div class="min-w-0 flex-1">
        <h2 class="text-[14px] font-medium tracking-[-0.01em]">{{ heading }}</h2>
        <p class="mt-1 text-[13px] leading-[19px] text-ink-2">{{ im.away ? 'The panel is not answering right now. This page picks up again by itself.' : about }}</p>
        <div v-if="share !== null" class="mt-4 h-1.5 overflow-hidden rounded-full bg-well" role="progressbar" :aria-valuenow="Math.round(share * 100)" aria-valuemin="0" aria-valuemax="100">
          <div class="bar h-full origin-left rounded-full bg-accent" :style="{ transform: `scaleX(${share})` }" />
        </div>
        <p class="num mt-2 truncate text-[13px] leading-[19px]">{{ line }}</p>
      </div>
      <button v-if="view.state === 'reading' && !view.importedAt" class="btn btn-quiet h-8 shrink-0" :disabled="!!im.busy" @click="discard">Stop</button>
    </div>
  </Panel>
</template>

<style scoped>
.bar {
  transition: transform 400ms cubic-bezier(0.23, 1, 0.32, 1);
}
@media (prefers-reduced-motion: reduce) {
  .bar {
    transition: none;
  }
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import Select from '../../../components/ui/Select.vue'
import { amount, fromField, limitRows, toField } from '../../../lib/app/limits'
import type { LimitKey } from '../../../lib/api/contract'

const props = defineProps<{ name: LimitKey; fallback?: number; error?: string }>()
const model = defineModel<number | null>({ required: true })

const row = computed(() => limitRows.find((r) => r.key === props.name)!)
const inherits = computed(() => props.fallback !== undefined)
const mode = computed<'default' | 'set' | 'none'>({
  get: () => (model.value === null && inherits.value ? 'default' : model.value !== null && model.value < 0 ? 'none' : 'set'),
  set: (v) => (model.value = v === 'default' ? null : v === 'none' ? -1 : Math.max(0, props.fallback ?? 0) || fromField(props.name, row.value.unit === '%' ? 100 : 1)),
})
const options = computed(() => [
  ...(inherits.value ? [{ value: 'default' as const, label: 'Panel default', hint: amount(props.name, props.fallback!) }] : []),
  { value: 'set' as const, label: 'Up to' },
  { value: 'none' as const, label: 'No limit' },
])
const shown = computed(() => (model.value === null ? '' : toField(props.name, model.value)))

function type(e: Event) {
  const v = (e.target as HTMLInputElement).valueAsNumber
  model.value = Number.isFinite(v) && v >= 0 ? fromField(props.name, v) : inherits.value ? 0 : null
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <Select v-model="mode" class="h-9 w-[150px]" :options="options" :aria-label="row.label" />
    <label v-if="mode === 'set'" class="field field-wrap h-9 w-[130px]">
      <input :value="shown" type="number" min="0" :step="row.unit === 'gb' ? 0.5 : 1" class="num" :aria-label="`${row.label}, amount`" @input="type" />
      <span v-if="row.unit" class="text-[12px] text-ink-2">{{ row.unit === 'gb' ? 'GB' : '%' }}</span>
    </label>
    <span v-else-if="mode === 'default'" class="num text-[12.5px] text-ink-2">{{ amount(name, fallback!) }}</span>
    <p v-if="error" class="w-full text-[12px] text-bad">{{ error }}</p>
  </div>
</template>

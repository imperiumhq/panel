<script setup lang="ts">
import { computed } from 'vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import { ruleOf } from '../../../lib/rules'

const props = defineProps<{ rules: string; first: string; label: string }>()
const model = defineModel<string>({ required: true })
const rule = computed(() => ruleOf(props.rules, props.first))
const picks = computed(() => {
  const r = rule.value
  if (r.kind !== 'pick') return []
  return [...new Set([...r.options, model.value])].map((x) => ({ value: x, label: x || 'Empty' }))
})
</script>

<template>
  <div v-if="rule.kind === 'bool'" class="flex h-9 items-center gap-3">
    <Toggle :model-value="model === rule.on" type="button" :aria-label="label" @update:model-value="(v: boolean) => rule.kind === 'bool' && (model = v ? rule.on : rule.off)" />
    <span class="text-[13px]">{{ model === rule.on ? 'On' : 'Off' }}</span>
  </div>
  <Select v-else-if="rule.kind === 'pick'" v-model="model" class="h-9 w-full" :options="picks" />
  <input v-else v-model="model" class="field h-9 w-full font-mono text-[12.5px]" :inputmode="rule.kind === 'number' ? 'numeric' : undefined" :aria-label="label" spellcheck="false" autocomplete="off" />
</template>

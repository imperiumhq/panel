<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../components/Ico.vue'

const props = defineProps<{ value: string }>()

const rules = computed(() => [
  { ok: props.value.length >= 10, label: '10 or more characters' },
  { ok: /\d/.test(props.value), label: 'A number' },
  { ok: /[a-z]/.test(props.value) && /[A-Z]/.test(props.value), label: 'Upper and lower case' },
  { ok: /[^A-Za-z0-9]/.test(props.value), label: 'A symbol' },
])
const score = computed(() => (props.value ? rules.value.filter((r) => r.ok).length : 0))
const word = computed(() => ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][score.value])
const tone = computed(() => (score.value <= 1 ? 'bg-bad' : score.value === 2 ? 'bg-warn' : 'bg-good'))
</script>

<template>
  <div class="grid gap-2.5">
    <div class="flex items-center gap-3">
      <div class="grid flex-1 grid-cols-4 gap-1">
        <i v-for="i in 4" :key="i" class="h-1 rounded-full transition-colors duration-300" :class="i <= score ? tone : 'well-fill'" />
      </div>
      <span class="w-[60px] text-right text-[12px] text-ink-3">{{ value ? word : '' }}</span>
    </div>
    <ul class="grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] text-ink-3">
      <li v-for="r in rules" :key="r.label" class="flex items-center gap-1.5 transition-colors" :class="r.ok && 'text-ink-2'">
        <span class="grid size-3.5 place-items-center rounded-full transition-colors" :class="r.ok ? 'bg-good text-white' : 'shadow-[inset_0_0_0_1px_var(--color-edge)]'">
          <Ico v-if="r.ok" name="check" class="text-[9px]" />
        </span>
        {{ r.label }}
      </li>
    </ul>
  </div>
</template>

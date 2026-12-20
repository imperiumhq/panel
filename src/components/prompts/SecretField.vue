<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'

const props = defineProps<{ label: string; placeholder?: string; help?: string; invalid?: string; valid?: (v: string) => boolean }>()
const emit = defineEmits<{ enter: [] }>()
const model = defineModel<string>({ required: true })
const show = ref(false)
const touched = ref(false)
const bad = computed(() => (touched.value || model.value.length >= 12) && !!model.value.trim() && props.valid && !props.valid(model.value.trim()))

function input(e: Event) {
  model.value = (e.target as HTMLInputElement).value.trim()
}
</script>

<template>
  <div>
    <label class="mb-1.5 block text-[12.5px] font-medium">{{ label }}</label>
    <div class="field field-wrap pr-1" :class="bad && 'shadow-[inset_0_0_0_1px_var(--color-bad)]'">
      <input
        :value="model"
        :type="show ? 'text' : 'password'"
        :placeholder="placeholder"
        autocomplete="off"
        spellcheck="false"
        class="h-full font-mono text-[13px]"
        :aria-invalid="bad"
        @input="input"
        @blur="touched = true"
        @keydown.enter="emit('enter')"
      />
      <button type="button" class="icon-btn size-8" :title="show ? 'Hide' : 'Show'" @click="show = !show">
        <Ico :name="show ? 'eyeoff' : 'eye'" class="text-[15px]" />
      </button>
    </div>
    <p v-if="bad" class="mt-1.5 text-[12px] leading-[18px] text-bad">{{ invalid }}</p>
    <p v-else-if="help || $slots.help" class="mt-1.5 text-[12px] leading-[18px] text-ink-2"><slot name="help">{{ help }}</slot></p>
  </div>
</template>

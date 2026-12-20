<script setup lang="ts">
defineProps<{ disabled?: boolean }>()
const model = defineModel<boolean>({ required: true })
</script>

<template>
  <button
    role="switch"
    :aria-checked="model"
    :disabled="disabled"
    class="relative h-[20px] w-[34px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40"
    :class="model ? 'bg-accent' : 'bg-edge'"
    @click="model = !model"
  >
    <span
      class="absolute left-[2px] top-[2px] size-4 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
      :class="model && 'translate-x-[14px]'"
    />
  </button>
</template>

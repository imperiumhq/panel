<script setup lang="ts" generic="T extends string">
import RadioDot from '../../shell/ui/RadioDot.vue'

defineProps<{ legend: string; name: string; options: { value: T; label: string; hint: string }[] }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="mb-2 text-[13px] font-medium">{{ legend }}</legend>
    <div class="grid gap-2">
      <label v-for="o in options" :key="o.value" class="choice flex items-start gap-3 rounded-[var(--r-inner)] px-3.5 py-3" :class="model === o.value ? 'on' : 'opt-idle'">
        <input v-model="model" type="radio" :name="name" :value="o.value" class="sr-only" />
        <RadioDot :on="model === o.value" class="mt-0.5 shrink-0" />
        <span class="min-w-0">
          <span class="block text-[13px] font-medium">{{ o.label }}</span>
          <span class="block text-[12.5px] leading-[18px] text-ink-2">{{ o.hint }}</span>
        </span>
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.choice {
  position: relative;
  transition: box-shadow 0.15s;
}
.choice.on {
  box-shadow: inset 0 0 0 1.5px var(--color-accent);
}
.choice:has(:focus-visible) {
  outline: 2px solid var(--focus-ring, var(--color-ink-3));
  outline-offset: 2px;
}
</style>

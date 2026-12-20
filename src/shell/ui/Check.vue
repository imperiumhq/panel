<script setup lang="ts">
defineProps<{ label?: string; hint?: string; disabled?: boolean; indeterminate?: boolean }>()
const model = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="dh-check" :class="disabled && 'pointer-events-none opacity-45'">
    <input v-model="model" type="checkbox" :disabled="disabled" :indeterminate="indeterminate && !model" />
    <span class="box" :class="indeterminate && !model && 'mixed'" aria-hidden="true" />
    <span v-if="label || $slots.default" class="min-w-0 leading-[18px]">
      <span class="block text-ink"><slot>{{ label }}</slot></span>
      <span v-if="hint" class="block text-[12px] leading-[17px] text-ink-3">{{ hint }}</span>
    </span>
  </label>
</template>

<style scoped>
.dh-check {
  position: relative;
  display: inline-flex;
  align-items: flex-start;
  gap: 0.6em;
  font-size: 13px;
  cursor: pointer;
}
.dh-check input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.box {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 1.3em;
  height: 1.3em;
  margin-top: 0.5px;
  border-radius: 0.36em;
  background: var(--color-well);
  box-shadow: inset 0 0 0 1px var(--ctl-edge);
  transition: background-color 150ms cubic-bezier(0.23, 1, 0.32, 1);
}
.box::after {
  content: '';
  width: 0.6em;
  height: 0.32em;
  border-left: 0.13em solid #fff;
  border-bottom: 0.13em solid #fff;
  opacity: 0;
  transform: translateY(-0.06em) rotate(-45deg);
  transition: opacity 150ms cubic-bezier(0.23, 1, 0.32, 1);
}
.box.mixed::after {
  height: 0;
  border-left: 0;
  transform: none;
}
input:checked + .box,
.box.mixed {
  background: var(--color-accent);
  box-shadow: none;
}
input:checked + .box::after,
.box.mixed::after {
  opacity: 1;
}
input:focus-visible + .box {
  outline: 2px solid var(--color-ink-3);
  outline-offset: 2px;
}
</style>

<script setup lang="ts">
withDefaults(defineProps<{ on: boolean; i?: number; row?: boolean }>(), { i: 0 })
</script>

<template>
  <button class="pick relative rounded-[var(--r-inner)] text-left" :class="[on && 'on', row ? 'flex items-center gap-3.5 px-3.5 py-3' : 'p-3.5']" :style="{ '--i': i }" :aria-pressed="on">
    <span v-if="!row" class="dot absolute right-3 top-3 size-4 rounded-full" />
    <slot />
    <span v-if="row" class="dot size-4 shrink-0 rounded-full" />
  </button>
</template>

<style scoped>
.pick {
  box-shadow: inset 0 0 0 1px var(--ctl-line);
  transition:
    box-shadow 0.2s var(--ease-out-soft),
    background-color 0.2s var(--ease-out-soft),
    transform 0.2s var(--ease-out-soft);
  animation: pick-in 0.45s var(--ease-out-soft) calc(var(--i) * 35ms + 140ms) both;
}
.pick:hover {
  box-shadow: inset 0 0 0 1px var(--color-edge);
}
.pick:active {
  transform: scale(0.985);
}
.pick.on {
  background: color-mix(in srgb, var(--color-accent) 5%, var(--color-ground));
  box-shadow: inset 0 0 0 1.5px var(--color-accent);
}
.dot {
  display: grid;
  place-items: center;
  background: var(--ctl-fill);
  box-shadow: inset 0 0 0 1px var(--ctl-edge);
  transition: background-color 150ms cubic-bezier(0.23, 1, 0.32, 1);
}
.dot::after {
  content: '';
  width: 7px;
  height: 3.6px;
  border-left: 1.6px solid #fff;
  border-bottom: 1.6px solid #fff;
  opacity: 0;
  transform: translateY(-0.6px) rotate(-45deg) scale(0.6);
  transition:
    opacity 150ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
}
.on .dot {
  background: var(--color-accent);
  box-shadow: none;
}
.on .dot::after {
  opacity: 1;
  transform: translateY(-0.6px) rotate(-45deg) scale(1);
}
@keyframes pick-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
</style>

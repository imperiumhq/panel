<script setup lang="ts">
defineProps<{ on: boolean }>()
</script>

<template>
  <span class="dot grid size-4 place-items-center rounded-full" :class="on ? 'on' : 'radio-idle'" aria-hidden="true" />
</template>

<style scoped>
.dot {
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
.dot.on {
  background: var(--color-accent);
}
.dot.on::after {
  opacity: 1;
  transform: translateY(-0.6px) rotate(-45deg) scale(1);
}
</style>

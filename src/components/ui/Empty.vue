<script setup lang="ts">
defineProps<{ title: string; body?: string }>()
</script>

<template>
  <div class="relative grid justify-items-center overflow-hidden px-6 pb-7 text-center">
    <div class="empty-band absolute inset-x-0 top-0 h-[96px]" />
    <div class="empty-art relative mt-9 h-16 w-[132px]">
      <span class="raised absolute inset-0 origin-bottom -translate-y-3.5 scale-[0.84] opacity-60" />
      <span class="raised absolute inset-0 origin-bottom -translate-y-[7px] scale-[0.92] opacity-85" />
      <span class="raised absolute inset-0 grid grid-cols-[auto_1fr] content-center gap-x-2.5 gap-y-1.5 px-3.5">
        <i class="row-span-2 size-7 self-center rounded-full border-[1.5px] border-dashed border-accent/60 bg-accent/[0.08]" />
        <i class="h-1.5 w-[70%] rounded-full well-fill" />
        <i class="h-1.5 w-[45%] rounded-full well-fill" />
      </span>
    </div>
    <h3 class="relative mt-5 text-[14px] font-medium tracking-[-0.015em]">{{ title }}</h3>
    <p v-if="body" class="relative mt-1 max-w-[340px] text-[13px] leading-[20px] text-ink-2">{{ body }}</p>
    <div v-if="$slots.default" class="relative mt-4 flex flex-wrap justify-center gap-2"><slot /></div>
  </div>
</template>

<style scoped>
.empty-band {
  background: linear-gradient(color-mix(in srgb, var(--color-accent) 70%, var(--color-ground)), color-mix(in srgb, var(--color-accent) 40%, var(--color-ground)));
  -webkit-mask-image: linear-gradient(#000 0%, transparent 45%), radial-gradient(circle, #000 1.3px, transparent 1.6px);
  mask-image: linear-gradient(#000 0%, transparent 45%), radial-gradient(circle, #000 1.3px, transparent 1.6px);
  -webkit-mask-size: auto, 5px 5px;
  mask-size: auto, 5px 5px;
  -webkit-mask-composite: source-over;
  mask-composite: add;
  opacity: 0.85;
}
.empty-art {
  animation: empty-in 0.5s var(--ease-out-soft) both;
}
@keyframes empty-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
</style>

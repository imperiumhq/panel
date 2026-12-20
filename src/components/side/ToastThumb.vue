<script setup lang="ts">
defineProps<{ kind: string }>()
</script>

<template>
  <span class="relative flex h-[46px] w-full items-end justify-center overflow-hidden rounded-[6px] bg-[#f1f1ef] pb-[7px] shadow-[inset_0_0_0_1px_#e6e6e3]">
    <template v-if="kind === 'stack'">
      <i class="absolute bottom-[13px] h-[14px] w-[64%] rounded-[3px] bg-white/70 shadow-[0_0_0_0.5px_#dcdcd8]" />
      <i class="absolute bottom-[10px] h-[14px] w-[70%] rounded-[3px] bg-white/90 shadow-[0_0_0_0.5px_#dcdcd8]" />
    </template>
    <span
      class="relative flex h-[16px] w-[76%] items-center gap-[4px] overflow-hidden rounded-[3.5px] px-[5px]"
      :class="kind === 'inverted' ? 'bg-[#1c1c1c]' : 'bg-white shadow-[0_0_0_0.5px_#dcdcd8,0_2px_4px_-1px_rgb(0_0_0/0.08)]'"
    >
      <i v-if="kind === 'bar'" class="absolute inset-y-0 left-0 w-[2px] bg-[#16a34a]" />
      <i v-if="kind === 'classic' || kind === 'stack' || kind === 'inverted'" class="size-[6px] shrink-0 rounded-full bg-[#16a34a]" />
      <i v-if="kind === 'minimal'" class="h-[3px] w-[5px] shrink-0 -rotate-45 border-b-[1.5px] border-l-[1.5px] border-[#16a34a]" />
      <i class="h-[3px] flex-1 rounded-full" :class="[kind === 'inverted' ? 'bg-white/50' : 'bg-[#cfcfca]', kind === 'bar' && 'ml-[2px]']" />
    </span>
  </span>
</template>

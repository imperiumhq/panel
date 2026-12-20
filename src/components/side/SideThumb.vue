<script setup lang="ts">
defineProps<{ kind: string }>()
</script>

<template>
  <span class="relative block h-[46px] w-full overflow-hidden rounded-[6px] bg-[#f1f1ef] shadow-[inset_0_0_0_1px_#e6e6e3]">
    <span v-if="kind === 'classic' || kind === 'rail' || kind === 'glass' || kind === 'dark' || kind === 'minimal' || kind === 'inset'" class="absolute inset-y-0 left-0 flex flex-col gap-[3px] px-[4px] pt-[6px]" :class="{
      'w-[26px] border-r border-[#e3e3e0] bg-white': kind === 'classic',
      'w-[11px] items-center border-r border-[#e3e3e0] bg-white !px-0': kind === 'rail',
      'w-[26px] border-r border-white bg-white/55 backdrop-blur': kind === 'glass',
      'w-[26px] bg-[#16181d]': kind === 'dark',
      'w-[26px] border-r border-[#dcdcd8]': kind === 'minimal',
      'w-[26px]': kind === 'inset',
    }">
      <template v-if="kind === 'rail'">
        <i v-for="i in 5" :key="i" class="size-[4px] rounded-[1px]" :class="i === 2 ? 'bg-[#2563ff]' : 'bg-[#c9c9c4]'" />
      </template>
      <template v-else>
        <i v-for="i in 5" :key="i" class="relative h-[4px] rounded-[1.5px]" :class="[
          i === 2 && kind !== 'minimal' ? (kind === 'dark' ? 'bg-white/25' : 'bg-[#e8ebf3] shadow-[inset_0_0_0_0.5px_#d9dbe3]') : '',
          kind === 'dark' ? 'after:bg-white/40' : 'after:bg-[#bdbdb8]',
          'after:absolute after:inset-y-[1px] after:left-[2px] after:w-[60%] after:rounded-full',
          kind === 'minimal' && i === 2 && 'before:absolute before:-left-[4px] before:inset-y-0 before:w-[1.5px] before:bg-[#2563ff]',
        ]" />
      </template>
    </span>
    <span v-if="kind === 'floating'" class="absolute bottom-[3px] left-[3px] top-[3px] flex w-[24px] flex-col gap-[3px] rounded-[4px] bg-white px-[3px] pt-[5px] shadow-[0_0_0_0.5px_#dcdcd8,0_1px_2px_rgb(0_0_0/0.06)]">
      <i v-for="i in 5" :key="i" class="h-[3.5px] rounded-[1.5px]" :class="i === 2 ? 'bg-[#e8ebf3]' : 'bg-[#e1e1dd]'" />
    </span>
    <span v-if="kind === 'dual'" class="absolute inset-y-0 left-0 flex">
      <span class="flex w-[9px] flex-col items-center gap-[3px] border-r border-[#e3e3e0] bg-[#ebebe8] pt-[6px]"><i v-for="i in 3" :key="i" class="size-[4px] rounded-[1px]" :class="i === 1 ? 'bg-[#2563ff]' : 'bg-[#c9c9c4]'" /></span>
      <span class="flex w-[20px] flex-col gap-[3px] border-r border-[#e3e3e0] bg-white px-[3px] pt-[6px]"><i v-for="i in 4" :key="i" class="h-[3.5px] rounded-[1.5px]" :class="i === 1 ? 'bg-[#e8ebf3]' : 'bg-[#e1e1dd]'" /></span>
    </span>
    <span class="absolute right-[5px] top-[7px] flex flex-col gap-[4px]" :class="kind === 'rail' ? 'left-[16px]' : kind === 'floating' ? 'left-[33px]' : 'left-[32px]'">
      <i class="h-[3px] w-[45%] rounded-full bg-[#cfcfca]" />
      <i class="h-[12px] rounded-[2.5px] bg-white shadow-[0_0_0_0.5px_#e3e3e0]" />
      <i class="h-[12px] rounded-[2.5px] bg-white shadow-[0_0_0_0.5px_#e3e3e0]" />
    </span>
  </span>
</template>

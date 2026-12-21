<script setup lang="ts">
import Bone from './Bone.vue'
import Line from './Line.vue'

withDefaults(defineProps<{ n?: number; tall?: boolean; end?: boolean }>(), { n: 6, end: true })
</script>

<template>
  <div class="divide-y divide-line">
    <div v-for="i in n" :key="i" class="flex items-center gap-3 px-4 text-[13px]" :class="tall ? 'h-[60px]' : 'h-[52px]'">
      <Bone class="size-4 shrink-0" />
      <Line :style="{ width: `${26 + ((i * 37) % 34)}%` }" />
      <Line v-if="end" class="ml-auto w-14 shrink-0" />
    </div>
  </div>
</template>

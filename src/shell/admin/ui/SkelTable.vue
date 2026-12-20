<script setup lang="ts">
import Bone from '../../../components/skel/Bone.vue'

withDefaults(defineProps<{ rows?: number; cols?: string; n?: number; toolbar?: boolean; lead?: boolean; h?: number }>(), { rows: 6, cols: 'minmax(0,2fr) repeat(3,minmax(0,1fr))', n: 4, toolbar: true, lead: true, h: 56 })
const widths = ['w-40', 'w-20', 'w-24', 'w-16', 'w-28', 'w-14', 'w-32']
</script>

<template>
  <div class="sheet overflow-hidden">
    <div v-if="toolbar" class="flex h-[52px] items-center gap-2 border-b border-line px-3">
      <Bone class="h-8 w-[220px] max-w-[50%]" />
      <Bone class="h-7 w-[180px] max-sm:hidden" />
      <Bone class="ml-auto h-8 w-[120px]" />
    </div>
    <div class="hidden h-9 items-center gap-4 border-b border-line px-4 md:grid" :style="{ gridTemplateColumns: cols }">
      <Bone v-for="i in n" :key="i" class="h-2 w-12" />
    </div>
    <div v-for="r in rows" :key="r" class="skel-row grid items-center gap-4 border-b border-line px-4 last:border-b-0" :style="{ '--cols': cols, height: `${h}px` }">
      <div class="flex min-w-0 items-center gap-3">
        <Bone v-if="lead" class="size-7 shrink-0" />
        <div class="grid min-w-0 flex-1 gap-1.5">
          <Bone class="h-3 max-w-full" :class="widths[r % widths.length]" />
          <Bone class="h-2.5 w-28 max-w-full" />
        </div>
      </div>
      <Bone v-for="c in n - 1" :key="c" class="h-2.5 max-w-full max-md:hidden" :class="widths[(r + c) % widths.length]" />
    </div>
  </div>
</template>

<style scoped>
.skel-row {
  grid-template-columns: minmax(0, 1fr) auto;
}
@media (min-width: 768px) {
  .skel-row {
    grid-template-columns: var(--cols);
  }
}
</style>
